// Firestore's REST API: values, document names, listing, queries, reads and commits. Pure apart
// from the `fetch` it's given, so it's tested without a network, and shared by the site, the admin
// dashboard (in the browser, with the admin's Firebase ID token) and the scripts (with the Firebase
// CLI login's short-lived token). Node runs this file directly, so use only erasable TypeScript.

/** A Firestore REST value: https://firebase.google.com/docs/firestore/reference/rest/v1/Value */
export type FirestoreValue =
    | { nullValue: null }
    | { booleanValue: boolean }
    | { integerValue: string }
    | { doubleValue: number }
    | { stringValue: string }
    | { timestampValue: string }
    | { arrayValue: { values?: FirestoreValue[] } }
    | { mapValue: { fields?: Record<string, FirestoreValue> } };

export type Fields = Record<string, FirestoreValue>;

export interface FirestoreDocument {
    name: string;
    fields?: Fields;
    /** Set by Firestore on reads. */
    updateTime?: string;
}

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
export function toFields(object: object): Fields {
    const fields: Fields = {};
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
    if ('timestampValue' in value) return value.timestampValue;
    if ('arrayValue' in value)
        return (value.arrayValue.values ?? []).map(fromValue);
    if ('mapValue' in value) return fromFields(value.mapValue.fields ?? {});
    throw new Error(`Unsupported Firestore value: ${Object.keys(value)[0]}`);
}

export function fromFields(fields: Fields): Record<string, unknown> {
    const object: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(fields))
        object[key] = fromValue(value);
    return object;
}

export interface FirestoreTarget {
    projectId: string;
    databaseId: string;
    apiKey?: string;
    /** Where the API is. Defaults to Google's; the emulator is http://127.0.0.1:8080. */
    origin?: string;
}

const FIRESTORE_ORIGIN = 'https://firestore.googleapis.com';

export const documentsUrl = ({
    projectId,
    databaseId,
    origin = FIRESTORE_ORIGIN,
}: FirestoreTarget) =>
    `${origin}/v1/projects/${projectId}/databases/${encodeURIComponent(databaseId)}/documents`;

/** The REST resource name of a document, as commit writes use it. */
export const documentName = (
    { projectId, databaseId }: FirestoreTarget,
    path: string
) => `projects/${projectId}/databases/${databaseId}/documents/${path}`;

/** The last part of a document's name: its id. */
export const documentId = (doc: Pick<FirestoreDocument, 'name'>) =>
    doc.name.split('/').pop() ?? '';

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface RequestOptions {
    fetch?: Fetch;
    headers?: Record<string, string>;
    timeoutMs?: number;
}

/** A Firestore error, with its HTTP status (403 when the rules refuse). */
export class FirestoreError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.name = 'FirestoreError';
        this.status = status;
    }
}

async function request(
    target: FirestoreTarget,
    url: URL,
    what: string,
    {
        fetch: fetchImpl = fetch,
        headers = {},
        timeoutMs = 8000,
        notFoundOk = false,
        ...init
    }: RequestOptions & { method?: string; body?: string; notFoundOk?: boolean }
): Promise<Response> {
    if (target.apiKey) url.searchParams.set('key', target.apiKey);
    const response = await fetchImpl(url.toString(), {
        ...init,
        headers: init.body
            ? { 'content-type': 'application/json', ...headers }
            : headers,
        signal: AbortSignal.timeout(timeoutMs),
        // Callers cache the parsed result themselves (src/lib/profile-store.ts).
        cache: 'no-store',
    });
    if (!response.ok && !(notFoundOk && response.status === 404))
        throw new FirestoreError(
            `Firestore ${what} failed: ${response.status} ${response.statusText} ${(await response.text().catch(() => '')).slice(0, 300)}`.trim(),
            response.status
        );
    return response;
}

/**
 * Every document in a collection, a page at a time. Only for callers the rules let read
 * everything (admins, the CLI). Throws on any error, including a timeout.
 */
export async function listDocuments(
    target: FirestoreTarget,
    collection: string,
    {
        pageSize = 300,
        mask,
        ...options
    }: RequestOptions & {
        pageSize?: number;
        /** Only these fields, to keep a list small. */
        mask?: string[];
    } = {}
): Promise<FirestoreDocument[]> {
    const docs: FirestoreDocument[] = [];
    let pageToken = '';
    do {
        const url = new URL(`${documentsUrl(target)}/${collection}`);
        url.searchParams.set('pageSize', String(pageSize));
        if (pageToken) url.searchParams.set('pageToken', pageToken);
        for (const field of mask ?? [])
            url.searchParams.append('mask.fieldPaths', field);
        const response = await request(target, url, `list ${collection}`, {
            ...options,
            notFoundOk: true,
        });
        if (response.status === 404) break;
        const page = (await response.json()) as {
            documents?: FirestoreDocument[];
            nextPageToken?: string;
        };
        docs.push(...(page.documents ?? []));
        pageToken = page.nextPageToken ?? '';
    } while (pageToken);
    return docs;
}

/**
 * The documents in a collection whose `field` equals `value`. The public site's reads go through
 * this, because the rules only allow a list that asks for published documents.
 */
export async function queryEqual(
    target: FirestoreTarget,
    collection: string,
    field: string,
    value: string,
    options: RequestOptions = {}
): Promise<FirestoreDocument[]> {
    const url = new URL(`${documentsUrl(target)}:runQuery`);
    const response = await request(target, url, `query ${collection}`, {
        ...options,
        method: 'POST',
        body: JSON.stringify(equalQuery(collection, field, value)),
    });
    const rows = (await response.json()) as { document?: FirestoreDocument }[];
    return rows.flatMap((r) => (r.document ? [r.document] : []));
}

/** The body of a runQuery request for `field == value`. */
export const equalQuery = (
    collection: string,
    field: string,
    value: string
) => ({
    structuredQuery: {
        from: [{ collectionId: collection }],
        where: {
            fieldFilter: {
                field: { fieldPath: field },
                op: 'EQUAL',
                value: { stringValue: value },
            },
        },
    },
});

/** One document, or null when it doesn't exist. */
export async function getDocument(
    target: FirestoreTarget,
    path: string,
    options: RequestOptions = {}
): Promise<FirestoreDocument | null> {
    const url = new URL(`${documentsUrl(target)}/${path}`);
    const response = await request(target, url, `get ${path}`, {
        ...options,
        notFoundOk: true,
    });
    if (response.status === 404) return null;
    return (await response.json()) as FirestoreDocument;
}

/** A write in a commit: https://firebase.google.com/docs/firestore/reference/rest/v1/Write */
export type Write =
    | {
          update: { name: string; fields: Fields };
          /** Only these fields change; without it the whole document is replaced. */
          updateMask?: { fieldPaths: string[] };
          currentDocument?: { exists: boolean } | { updateTime: string };
      }
    | {
          delete: string;
          currentDocument?: { exists: boolean } | { updateTime: string };
      };

/** Applies writes, at most 500 at a time; each batch all or nothing. */
export async function commit(
    target: FirestoreTarget,
    writes: Write[],
    options: RequestOptions = {}
): Promise<void> {
    for (let i = 0; i < writes.length; i += 500) {
        const url = new URL(`${documentsUrl(target)}:commit`);
        await request(target, url, 'commit', {
            ...options,
            method: 'POST',
            body: JSON.stringify({ writes: writes.slice(i, i + 500) }),
        });
    }
}
