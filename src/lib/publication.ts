// The draft → published flow (Jade, 2026-12-20). Every profile and department document carries:
//   publishStatus  'draft' (only admins see it), 'published' (public) or 'rejected' (kept for the
//                  record, only admins see it; Delete removes a document for good)
//   createdAt, updatedAt, publishedAt   ISO 8601 strings (strings, not Firestore timestamps, so
//                  the code that ran before this flow could still read the documents)
//   order          the order profiles were added in, for "newest first"
// The field is `publishStatus`, not `status`, because a profile's `status` is already where the
// person stands now (fired, convicted…).
//
// Changes to a profile that's already published wait in revisions/<id> until Jade approves them,
// so the public copy never shows unreviewed facts.
//
// Pure: these build the Firestore writes, and the admin dashboard and the scripts send them.
// Node runs this file directly, so use only erasable TypeScript.
import type { DepartmentRecord } from './department-data.ts';
import {
    documentName,
    toFields,
    type FirestoreTarget,
    type Write,
} from './firestore-rest.ts';
import type { ProfileRecord } from './profile-data.ts';

export const PUBLISH_FIELD = 'publishStatus';

export const PUBLISH_STATUSES = {
    draft: 'Draft',
    published: 'Published',
    rejected: 'Rejected',
} as const;

export type PublishStatus = keyof typeof PUBLISH_STATUSES;

export const isPublishStatus = (value: unknown): value is PublishStatus =>
    typeof value === 'string' && Object.hasOwn(PUBLISH_STATUSES, value);

export interface Meta {
    publishStatus: PublishStatus;
    createdAt: string;
    updatedAt: string;
    /** When it was last published. Kept after an unpublish, as a record. */
    publishedAt?: string;
    order?: number;
}

export const META_FIELDS = [
    PUBLISH_FIELD,
    'createdAt',
    'updatedAt',
    'publishedAt',
    'order',
] as const;

/** What an admin can do to a document, and the status each leads to. */
export const ACTIONS = {
    approve: { label: 'Approve and publish', from: ['draft'], to: 'published' },
    unpublish: { label: 'Unpublish', from: ['published'], to: 'draft' },
    reject: { label: 'Reject', from: ['draft', 'published'], to: 'rejected' },
    reopen: { label: 'Move back to drafts', from: ['rejected'], to: 'draft' },
} as const satisfies Record<
    string,
    { label: string; from: readonly PublishStatus[]; to: PublishStatus }
>;

export type Action = keyof typeof ACTIONS;

/** The status after an action, or null when the action doesn't apply. */
export function nextStatus(
    status: PublishStatus,
    action: Action
): PublishStatus | null {
    const { from, to } = ACTIONS[action];
    return (from as readonly PublishStatus[]).includes(status) ? to : null;
}

/** The actions that apply to a document in this status. */
export const actionsFor = (status: PublishStatus): Action[] =>
    (Object.keys(ACTIONS) as Action[]).filter(
        (a) => nextStatus(status, a) !== null
    );

/** The next `order`: after every other profile, so the newest shows first. */
export const nextOrder = (metas: Partial<Meta>[]) =>
    Math.max(-1, ...metas.map((m) => m.order ?? -1)) + 1;

type Collection = 'profiles' | 'departments';
type Record_ = ProfileRecord | DepartmentRecord;

const fieldsOf = (record: Record_, meta: Partial<Meta>) => ({
    ...toFields(record),
    ...toFields(meta),
});

/** A new draft. Fails if the document exists, so a draft never overwrites anything. */
export function createDraftWrite(
    target: FirestoreTarget,
    collection: Collection,
    record: Record_,
    now: string,
    order?: number
): Write {
    const meta: Meta = {
        publishStatus: 'draft',
        createdAt: now,
        updatedAt: now,
        ...(order === undefined ? {} : { order }),
    };
    return {
        update: {
            name: documentName(target, `${collection}/${record.id}`),
            fields: fieldsOf(record, meta),
        },
        currentDocument: { exists: false },
    };
}

/** Replaces a document's record (an edit), keeping its publication fields. */
export function saveWrite(
    target: FirestoreTarget,
    collection: Collection,
    record: Record_,
    meta: Partial<Meta>,
    now: string
): Write {
    return {
        update: {
            name: documentName(target, `${collection}/${record.id}`),
            fields: fieldsOf(record, { ...meta, updatedAt: now }),
        },
        currentDocument: { exists: true },
    };
}

/**
 * Moves a document to its next status. Only the publication fields change, so it can't undo an
 * edit made in the meantime. Throws when the action doesn't apply.
 */
export function transitionWrite(
    target: FirestoreTarget,
    collection: Collection,
    id: string,
    status: PublishStatus,
    action: Action,
    now: string,
    order?: number
): Write {
    const to = nextStatus(status, action);
    if (!to) throw new Error(`Can't ${action} a ${status} ${collection} entry`);
    const change: Partial<Meta> = { publishStatus: to, updatedAt: now };
    if (to === 'published') {
        change.publishedAt = now;
        if (order !== undefined) change.order = order;
    }
    return {
        update: {
            name: documentName(target, `${collection}/${id}`),
            fields: toFields(change),
        },
        updateMask: { fieldPaths: Object.keys(change) },
        currentDocument: { exists: true },
    };
}

export function deleteWrite(
    target: FirestoreTarget,
    collection: Collection | 'revisions',
    id: string
): Write {
    return { delete: documentName(target, `${collection}/${id}`) };
}

/** Proposed changes to a published profile, at revisions/<id>. Replaces any earlier proposal. */
export function revisionWrite(
    target: FirestoreTarget,
    profile: ProfileRecord,
    now: string,
    createdAt: string = now
): Write {
    return {
        update: {
            name: documentName(target, `revisions/${profile.id}`),
            fields: toFields({ ...profile, createdAt, updatedAt: now }),
        },
    };
}

/** Approving a revision: the profile takes the proposed record, and the revision goes. */
export function approveRevisionWrites(
    target: FirestoreTarget,
    proposed: ProfileRecord,
    meta: Partial<Meta>,
    now: string
): Write[] {
    return [
        saveWrite(target, 'profiles', proposed, meta, now),
        deleteWrite(target, 'revisions', proposed.id),
    ];
}

/** JSON with object keys sorted: Firestore returns map keys in its own order. */
export function stableJson(value: unknown): string {
    const sort = (v: unknown): unknown => {
        if (Array.isArray(v)) return v.map(sort);
        if (v && typeof v === 'object')
            return Object.fromEntries(
                Object.keys(v)
                    .sort()
                    .map((k) => [k, sort((v as Record<string, unknown>)[k])])
            );
        return v;
    };
    return JSON.stringify(sort(value)) ?? 'undefined';
}

const same = (a: unknown, b: unknown) => stableJson(a) === stableJson(b);

/**
 * What a revision changes, in words, for the admin list and the draft script: "2 events added",
 * "title changed".
 */
export function describeChanges(
    before: ProfileRecord,
    after: ProfileRecord
): string[] {
    const changes: string[] = [];
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const key of keys) {
        const a = (before as unknown as Record<string, unknown>)[key];
        const b = (after as unknown as Record<string, unknown>)[key];
        if (same(a, b)) continue;
        if (Array.isArray(a) || Array.isArray(b)) {
            const left = (Array.isArray(a) ? a : []).map(stableJson);
            const right = (Array.isArray(b) ? b : []).map(stableJson);
            const added = right.filter((x) => !left.includes(x)).length;
            const removed = left.filter((x) => !right.includes(x)).length;
            const parts = [
                added ? `${added} added` : '',
                removed ? `${removed} removed` : '',
            ].filter(Boolean);
            changes.push(`${key}: ${parts.join(', ') || 'reordered'}`);
        } else if (a === undefined) changes.push(`${key} added`);
        else if (b === undefined) changes.push(`${key} removed`);
        else changes.push(`${key} changed`);
    }
    return changes;
}
