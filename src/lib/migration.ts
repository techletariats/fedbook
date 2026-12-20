// The one-time move to the draft → published flow (`pnpm migrate:firestore`), worked out without a
// network so the dry run is tested. Safe to run again: it only touches what isn't migrated yet.
//   - Every profile document without `publishStatus` becomes published, with createdAt (its
//     `added` day), publishedAt (the same) and updatedAt (now). Only those fields are written,
//     with a precondition that the document exists, so no profile is replaced.
//   - A profile in the last profiles.json that Firestore doesn't have is written as published:
//     the old site showed bundled profiles Firestore lacked, so it's live today.
//   - Every department in the last departments.json that Firestore doesn't have is written as
//     published.
//   - Where Firestore and profiles.json disagree, Firestore wins (it's what the site shows) and
//     the difference is reported.
// Node runs this file directly, so use only erasable TypeScript.
import type { DepartmentRecord } from './department-data.ts';
import { documentToProfile } from './firestore-profiles.ts';
import {
    documentId,
    documentName,
    fromFields,
    toFields,
    type FirestoreDocument,
    type FirestoreTarget,
    type Write,
} from './firestore-rest.ts';
import type { ProfileRecord } from './profile-data.ts';
import {
    PUBLISH_FIELD,
    nextOrder,
    stableJson,
    type Meta,
} from './publication.ts';

export interface MigrationInput {
    target: FirestoreTarget;
    now: string;
    profileDocs: FirestoreDocument[];
    departmentDocs: FirestoreDocument[];
    /** From the last commit that had src/data/profiles.json. */
    bundledProfiles: ProfileRecord[];
    bundledDepartments: DepartmentRecord[];
}

export interface MigrationPlan {
    writes: Write[];
    /** Profiles given publishStatus, ids. */
    marked: string[];
    /** Profiles already migrated. */
    alreadyMigrated: string[];
    /** Bundled profiles Firestore lacked, now written. */
    addedProfiles: string[];
    /** Bundled profiles whose Firestore copy differs (Firestore kept). */
    differing: string[];
    addedDepartments: string[];
    existingDepartments: string[];
}

const dayStart = (date: string | undefined, fallback: string) =>
    date && /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? `${date}T00:00:00.000Z`
        : fallback;

const same = (a: unknown, b: unknown) => stableJson(a) === stableJson(b);

export function planMigration(input: MigrationInput): MigrationPlan {
    const { target, now } = input;
    const plan: MigrationPlan = {
        writes: [],
        marked: [],
        alreadyMigrated: [],
        addedProfiles: [],
        differing: [],
        addedDepartments: [],
        existingDepartments: [],
    };
    const bundled = new Map(input.bundledProfiles.map((p) => [p.id, p]));
    const stored = new Set<string>();
    const metas: Partial<Meta>[] = [];

    for (const doc of input.profileDocs) {
        const id = documentId(doc);
        stored.add(id);
        const fields = fromFields(doc.fields ?? {});
        metas.push({ order: fields.order as number | undefined });
        const { profile } = documentToProfile(doc);
        const fromFile = bundled.get(id);
        if (fromFile && !same(fromFile, profile)) plan.differing.push(id);

        if (fields[PUBLISH_FIELD] !== undefined) {
            plan.alreadyMigrated.push(id);
            continue;
        }
        const added = profile.added ?? fromFile?.added;
        const created = dayStart(added, now);
        const change: Record<string, unknown> = {
            [PUBLISH_FIELD]: 'published',
            createdAt: fields.createdAt ?? created,
            publishedAt: fields.publishedAt ?? created,
            updatedAt: now,
        };
        if (!profile.added && added) change.added = added;
        plan.writes.push({
            update: {
                name: documentName(target, `profiles/${id}`),
                fields: toFields(change),
            },
            updateMask: { fieldPaths: Object.keys(change) },
            currentDocument: { exists: true },
        });
        plan.marked.push(id);
    }

    let order = nextOrder(metas);
    for (const p of input.bundledProfiles) {
        if (stored.has(p.id)) continue;
        const created = dayStart(p.added, now);
        const meta: Meta = {
            publishStatus: 'published',
            createdAt: created,
            publishedAt: created,
            updatedAt: now,
            order: order++,
        };
        plan.writes.push({
            update: {
                name: documentName(target, `profiles/${p.id}`),
                fields: { ...toFields(p), ...toFields(meta) },
            },
            currentDocument: { exists: false },
        });
        plan.addedProfiles.push(p.id);
    }

    const storedDepartments = new Set(input.departmentDocs.map(documentId));
    for (const d of input.bundledDepartments) {
        if (storedDepartments.has(d.id)) {
            plan.existingDepartments.push(d.id);
            continue;
        }
        const meta: Meta = {
            publishStatus: 'published',
            createdAt: now,
            publishedAt: now,
            updatedAt: now,
        };
        plan.writes.push({
            update: {
                name: documentName(target, `departments/${d.id}`),
                fields: { ...toFields(d), ...toFields(meta) },
            },
            currentDocument: { exists: false },
        });
        plan.addedDepartments.push(d.id);
    }
    return plan;
}
