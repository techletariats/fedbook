// Profiles and departments in Firestore: one document per profile at profiles/<id> and per
// department at departments/<id>, each with its publication fields (src/lib/publication.ts).
// The public site reads only published ones (the rules refuse anything else). Pure apart from the
// `fetch` it's given. Node runs this file directly, so use only erasable TypeScript.
import type { DepartmentRecord } from './department-data.ts';
import {
    documentId,
    fromFields,
    listDocuments,
    queryEqual,
    toFields,
    type Fields,
    type FirestoreDocument,
    type FirestoreTarget,
    type RequestOptions,
} from './firestore-rest.ts';
import { isRole, type ProfileRecord } from './profile-data.ts';
import {
    META_FIELDS,
    PUBLISH_FIELD,
    isPublishStatus,
    type Meta,
} from './publication.ts';

export const PROFILES = 'profiles';
export const DEPARTMENTS = 'departments';
/** Proposed changes to published profiles, waiting for Jade: revisions/<profile id>. */
export const REVISIONS = 'revisions';
/** admins/<uid> exists for each admin. Written only by `pnpm admin:add`. */
export const ADMINS = 'admins';

/** A document's fields, split into the record and its publication fields. */
function split(fields: Fields = {}): {
    record: Record<string, unknown>;
    meta: Partial<Meta>;
} {
    const all = fromFields(fields);
    const meta: Record<string, unknown> = {};
    for (const key of META_FIELDS)
        if (key in all) {
            meta[key] = all[key];
            delete all[key];
        }
    if (
        meta[PUBLISH_FIELD] !== undefined &&
        !isPublishStatus(meta[PUBLISH_FIELD])
    )
        throw new Error(
            `unknown ${PUBLISH_FIELD} ${String(meta[PUBLISH_FIELD])}`
        );
    return { record: all, meta: meta as Partial<Meta> };
}

const STRING_FIELDS = [
    'id',
    'name',
    'title',
    'department',
    'departmentUrl',
    'state',
    'city',
    'district',
    'districtUrl',
    'image',
] as const;
const ARRAY_FIELDS = [
    'keywords',
    'details',
    'events',
    'sources',
    'media',
] as const;

/**
 * A document back to a profile and its publication fields. Throws when the document isn't a
 * whole profile, so a half-written document never reaches a page. `meta.publishStatus` is
 * undefined only for documents the migration hasn't reached yet.
 */
export function documentToProfile(doc: FirestoreDocument): {
    profile: ProfileRecord;
    meta: Partial<Meta>;
} {
    const id = documentId(doc);
    const { record, meta } = split(doc.fields);
    for (const key of STRING_FIELDS)
        if (typeof record[key] !== 'string')
            throw new Error(`profiles/${id}: ${key} isn't a string`);
    for (const key of ARRAY_FIELDS)
        if (!Array.isArray(record[key]))
            throw new Error(`profiles/${id}: ${key} isn't a list`);
    if (record.id !== id)
        throw new Error(`profiles/${id}: id field says ${String(record.id)}`);
    if (!isRole(String(record.role)))
        throw new Error(`profiles/${id}: unknown role ${String(record.role)}`);
    return { profile: record as unknown as ProfileRecord, meta };
}

export function documentToDepartment(doc: FirestoreDocument): {
    department: DepartmentRecord;
    meta: Partial<Meta>;
} {
    const id = documentId(doc);
    const { record, meta } = split(doc.fields);
    for (const key of ['id', 'name', 'state', 'city', 'website'])
        if (typeof record[key] !== 'string')
            throw new Error(`departments/${id}: ${key} isn't a string`);
    if (!Array.isArray(record.links))
        throw new Error(`departments/${id}: links isn't a list`);
    if (record.id !== id)
        throw new Error(
            `departments/${id}: id field says ${String(record.id)}`
        );
    return { department: record as unknown as DepartmentRecord, meta };
}

/** A record and its publication fields as a document's fields. */
export const recordToFields = (
    record: ProfileRecord | DepartmentRecord,
    meta: Partial<Meta>
): Fields => ({ ...toFields(record), ...toFields(meta) });

/** In the order they were added: Firestore lists documents by id. */
const byOrder = (a: { meta: Partial<Meta> }, b: { meta: Partial<Meta> }) =>
    (a.meta.order ?? Infinity) - (b.meta.order ?? Infinity);

/**
 * Every published profile, oldest first. Throws if there are none or any is malformed, so a
 * failed read is never cached as an empty site.
 *
 * TEMPORARY until `pnpm migrate:firestore` has run in production (remove after, see the PR's
 * runbook): when no document has `publishStatus` yet, the documents without one are the published
 * profiles of the old site. Drafts always have the field, so they're never shown. The old rules
 * allow that unfiltered read; the new ones refuse it, which only matters if nothing is published.
 */
export async function fetchPublishedProfiles(
    target: FirestoreTarget,
    options: RequestOptions = {}
): Promise<ProfileRecord[]> {
    let docs = await queryEqual(
        target,
        PROFILES,
        PUBLISH_FIELD,
        'published',
        options
    );
    if (docs.length === 0)
        docs = (await listDocuments(target, PROFILES, options)).filter(
            (d) => !d.fields?.[PUBLISH_FIELD]
        );
    if (docs.length === 0)
        throw new Error(`Firestore has no published ${PROFILES}`);
    return docs
        .map(documentToProfile)
        .sort(byOrder)
        .map((d) => d.profile);
}

/** Every published department, A to Z. An empty list is fine: departments are optional. */
export async function fetchPublishedDepartments(
    target: FirestoreTarget,
    options: RequestOptions = {}
): Promise<DepartmentRecord[]> {
    const docs = await queryEqual(
        target,
        DEPARTMENTS,
        PUBLISH_FIELD,
        'published',
        options
    );
    return docs
        .map((d) => documentToDepartment(d).department)
        .sort((a, b) => a.name.localeCompare(b.name));
}
