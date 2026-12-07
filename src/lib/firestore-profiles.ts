// Profiles in Firestore: one document per profile at profiles/<id>, read and written through
// Firestore's REST API. Pure apart from the `fetch` it's given, so it's tested without a network,
// and shared by the site (src/lib/profile-store.ts) and the import (scripts/import-profiles.ts).
// Node runs this file directly, so use only erasable TypeScript (no enums or namespaces).
import { isRole, type ProfileRecord } from './profile-data.ts';

/** A Firestore REST value: https://firebase.google.com/docs/firestore/reference/rest/v1/Value */
export type FirestoreValue =
    | { nullValue: null }
    | { booleanValue: boolean }
    | { integerValue: string }
    | { doubleValue: number }
    | { stringValue: string }
    | { arrayValue: { values?: FirestoreValue[] } }
    | { mapValue: { fields?: Record<string, FirestoreValue> } };

export interface FirestoreDocument {
    name: string;
    fields?: Record<string, FirestoreValue>;
}

/**
 * The field that keeps the order of src/data/profiles.json, since Firestore lists documents by
 * id. It's not part of a profile.
 */
export const ORDER_FIELD = 'order';

export function toValue(value: unknown): FirestoreValue {
    if (value === null) return { nullValue: null };
    if (typeof value === 'boolean') return { booleanValue: value };
    if (typeof value === 'number')
        return Number.isInteger(value)
            ? { integerValue: String(value) }
            : { doubleValue: value };
    if (typeof value === 'string') return { stringValue: value };
    if (Array.isArray(value))
        return { arrayValue: { values: value.map(toValue) } };
    if (typeof value === 'object')
        return { mapValue: { fields: toFields(value as object) } };
    throw new Error(`Can't store a ${typeof value} in Firestore`);
}

/** An object's fields, leaving out undefined ones (Firestore has no undefined). */
export function toFields(object: object): Record<string, FirestoreValue> {
    const fields: Record<string, FirestoreValue> = {};
    for (const [key, value] of Object.entries(object))
        if (value !== undefined) fields[key] = toValue(value);
    return fields;
}

export function fromValue(value: FirestoreValue): unknown {
    if ('nullValue' in value) return null;
    if ('booleanValue' in value) return value.booleanValue;
    if ('integerValue' in value) return Number(value.integerValue);
    if ('doubleValue' in value) return value.doubleValue;
    if ('stringValue' in value) return value.stringValue;
    if ('arrayValue' in value)
        return (value.arrayValue.values ?? []).map(fromValue);
    if ('mapValue' in value) return fromFields(value.mapValue.fields ?? {});
    throw new Error(`Unsupported Firestore value: ${Object.keys(value)[0]}`);
}

export function fromFields(
    fields: Record<string, FirestoreValue>
): Record<string, unknown> {
    const object: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(fields))
        object[key] = fromValue(value);
    return object;
}

/** The document for a profile: its fields plus its position in the source file. */
export function profileToFields(
    profile: ProfileRecord,
    order: number
): Record<string, FirestoreValue> {
    return { ...toFields(profile), [ORDER_FIELD]: toValue(order) };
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
 * A document back to a profile and its order. Throws when the document isn't a whole profile,
 * so a half-written import never reaches a page.
 */
export function documentToProfile(doc: FirestoreDocument): {
    profile: ProfileRecord;
    order: number;
} {
    const id = doc.name.split('/').pop() ?? '';
    const { [ORDER_FIELD]: order, ...rest } = fromFields(doc.fields ?? {});
    for (const key of STRING_FIELDS)
        if (typeof rest[key] !== 'string')
            throw new Error(`profiles/${id}: ${key} isn't a string`);
    for (const key of ARRAY_FIELDS)
        if (!Array.isArray(rest[key]))
            throw new Error(`profiles/${id}: ${key} isn't a list`);
    if (rest.id !== id)
        throw new Error(`profiles/${id}: id field says ${String(rest.id)}`);
    if (!isRole(String(rest.role)))
        throw new Error(`profiles/${id}: unknown role ${String(rest.role)}`);
    if (typeof order !== 'number')
        throw new Error(`profiles/${id}: ${ORDER_FIELD} isn't a number`);
    return { profile: rest as unknown as ProfileRecord, order };
}

/** Documents to profiles, in the source file's order. */
export function documentsToProfiles(
    docs: FirestoreDocument[]
): ProfileRecord[] {
    return docs
        .map(documentToProfile)
        .sort((a, b) => a.order - b.order)
        .map((d) => d.profile);
}

export interface FirestoreTarget {
    projectId: string;
    databaseId: string;
    apiKey?: string;
}

export const documentsUrl = ({ projectId, databaseId }: FirestoreTarget) =>
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(databaseId)}/documents`;

/** The REST resource name of a document, as commit writes use it. */
export const documentName = (
    { projectId, databaseId }: FirestoreTarget,
    path: string
) => `projects/${projectId}/databases/${databaseId}/documents/${path}`;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * Every document in a collection, a page at a time (pages stay well under Next's 2 MB cache
 * limit for a single fetch). Throws on any error, including a timeout.
 */
export async function listDocuments(
    target: FirestoreTarget,
    collection: string,
    {
        fetch: fetchImpl = fetch,
        headers = {},
        pageSize = 100,
        timeoutMs = 8000,
    }: {
        fetch?: Fetch;
        headers?: Record<string, string>;
        pageSize?: number;
        timeoutMs?: number;
    } = {}
): Promise<FirestoreDocument[]> {
    const docs: FirestoreDocument[] = [];
    let pageToken = '';
    do {
        const url = new URL(`${documentsUrl(target)}/${collection}`);
        url.searchParams.set('pageSize', String(pageSize));
        if (pageToken) url.searchParams.set('pageToken', pageToken);
        if (target.apiKey) url.searchParams.set('key', target.apiKey);
        const response = await fetchImpl(url.toString(), {
            headers,
            signal: AbortSignal.timeout(timeoutMs),
        });
        if (!response.ok)
            throw new Error(
                `Firestore list ${collection} failed: ${response.status} ${response.statusText}`
            );
        const page = (await response.json()) as {
            documents?: FirestoreDocument[];
            nextPageToken?: string;
        };
        docs.push(...(page.documents ?? []));
        pageToken = page.nextPageToken ?? '';
    } while (pageToken);
    return docs;
}

/** Every profile in Firestore, in source order. Throws if there are none or any is malformed. */
export async function fetchFirestoreProfiles(
    target: FirestoreTarget,
    collection: string,
    options?: Parameters<typeof listDocuments>[2]
): Promise<ProfileRecord[]> {
    const profiles = documentsToProfiles(
        await listDocuments(target, collection, options)
    );
    if (profiles.length === 0)
        throw new Error(`Firestore ${collection} is empty`);
    return profiles;
}

/**
 * Firestore's profiles, or the bundled ones if Firestore can't be reached or returns something
 * that isn't a whole set of profiles. The site never breaks because of Firestore.
 */
export async function withFallback<T>(
    load: () => Promise<T>,
    fallback: () => T,
    onError: (error: unknown) => void = () => {}
): Promise<{ value: T; from: 'firestore' | 'bundled' }> {
    try {
        return { value: await load(), from: 'firestore' };
    } catch (error) {
        onError(error);
        return { value: fallback(), from: 'bundled' };
    }
}
