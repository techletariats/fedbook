// What `pnpm draft:add` does with a file, worked out without a network so it's tested: a new
// person becomes a draft (only admins see it); changes to a published person wait in
// revisions/<id> for Jade; a draft is replaced by a newer draft; a rejected person is refused
// unless --force. A new department in the file becomes a draft department.
// Node runs this file directly, so use only erasable TypeScript.
import {
    departmentId,
    spellingConflicts,
    validateDepartment,
    type DepartmentRecord,
} from './department-data.ts';
import type { FirestoreTarget, Write } from './firestore-rest.ts';
import {
    validateProfile,
    type ProfileRecord,
    type ValidateOptions,
} from './profile-data.ts';
import {
    createDraftWrite,
    describeChanges,
    nextOrder,
    revisionWrite,
    saveWrite,
    type Meta,
} from './publication.ts';

/** The file: a profile, or { profile, department }. */
export function readDraftFile(json: unknown): {
    profile: unknown;
    department?: unknown;
} {
    if (
        typeof json === 'object' &&
        json !== null &&
        'profile' in json &&
        !('id' in json)
    ) {
        const { profile, department } = json as {
            profile: unknown;
            department?: unknown;
        };
        return { profile, department };
    }
    return { profile: json };
}

export interface ExistingState {
    /** The stored profile with this id, if any. */
    profile: { profile: ProfileRecord; meta: Partial<Meta> } | null;
    /** A revision already waiting for this id. */
    revisionCreatedAt?: string;
    /** Whether departments/<id of the file's department> exists. */
    departmentExists: boolean;
    /** Every stored profile's publication fields and department, for order and spelling. */
    others: { id: string; department: string; meta: Partial<Meta> }[];
}

export interface DraftPlan {
    errors: string[];
    /** What will happen, in words. */
    notes: string[];
    writes: Write[];
    kind: 'draft' | 'update-draft' | 'revision' | 'none';
    profile: ProfileRecord | null;
}

export function planDraft(
    input: { profile: unknown; department?: unknown },
    existing: ExistingState,
    {
        target,
        now,
        force = false,
        validate = {},
    }: {
        target: FirestoreTarget;
        now: string;
        force?: boolean;
        validate?: ValidateOptions;
    }
): DraftPlan {
    const none = (errors: string[], notes: string[] = []): DraftPlan => ({
        errors,
        notes,
        writes: [],
        kind: 'none',
        profile: null,
    });
    const { profile, errors } = validateProfile(input.profile, validate);
    if (!profile) return none(errors);

    let department: DepartmentRecord | null = null;
    if (input.department !== undefined && input.department !== null) {
        const checked = validateDepartment(input.department);
        if (!checked.department)
            return none(checked.errors.map((e) => `department: ${e}`));
        department = checked.department;
        if (department.id !== departmentId(profile.department))
            return none([
                `department: "${department.name}" isn't the profile's department "${profile.department}"`,
            ]);
    }

    const spelling = spellingConflicts([
        ...existing.others
            .filter((o) => o.id !== profile.id)
            .map((o) => o.department),
        profile.department,
    ]).filter((e) => e.includes(`"${profile.department}"`));
    if (spelling.length > 0) return none(spelling);

    const notes: string[] = [];
    const writes: Write[] = [];
    let kind: DraftPlan['kind'];
    const stored = existing.profile;
    const status = stored ? (stored.meta.publishStatus ?? 'published') : null;

    if (!stored) {
        kind = 'draft';
        writes.push(
            createDraftWrite(
                target,
                'profiles',
                profile,
                now,
                nextOrder(existing.others.map((o) => o.meta))
            )
        );
        notes.push(`New draft: profiles/${profile.id}. Only admins see it.`);
    } else if (status === 'draft') {
        kind = 'update-draft';
        writes.push(saveWrite(target, 'profiles', profile, stored.meta, now));
        notes.push(`Replaces the draft at profiles/${profile.id}.`);
    } else if (status === 'published') {
        kind = 'revision';
        const changes = describeChanges(stored.profile, profile);
        if (changes.length === 0)
            return none(
                [],
                [
                    `profiles/${profile.id} is published and already matches the file. Nothing to do.`,
                ]
            );
        writes.push(
            revisionWrite(
                target,
                profile,
                now,
                existing.revisionCreatedAt ?? now
            )
        );
        notes.push(
            `${profile.id} is published, so the changes wait at revisions/${profile.id} for approval${existing.revisionCreatedAt ? ' (replacing the earlier proposal)' : ''}:`,
            ...changes.map((c) => `  - ${c}`)
        );
    } else {
        if (!force)
            return none([
                `profiles/${profile.id} was rejected. Run again with --force to make it a draft again.`,
            ]);
        kind = 'update-draft';
        writes.push(
            saveWrite(
                target,
                'profiles',
                profile,
                { ...stored.meta, publishStatus: 'draft' },
                now
            )
        );
        notes.push(`profiles/${profile.id} was rejected; it's a draft again.`);
    }

    if (department) {
        if (existing.departmentExists)
            notes.push(
                `departments/${department.id} already exists; edit it in /admin/departments if the file's version is newer.`
            );
        else {
            writes.push(
                createDraftWrite(target, 'departments', department, now)
            );
            notes.push(`New draft department: departments/${department.id}.`);
        }
    }
    return { errors: [], notes, writes, kind, profile };
}
