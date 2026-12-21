// The photo bucket for the scripts, over the Cloud Storage JSON API, as the Firebase CLI login
// (scripts/lib/cli-auth.ts). That login is the project's owner, which storage.rules don't
// govern, so keep writes to what a script means to do. With FIREBASE_STORAGE_EMULATOR_HOST set,
// it talks to the local Storage emulator instead. Never print the token.
// Runs on Node's built-in TypeScript support, so keep to erasable syntax.
import { firebaseConfig } from '../../src/lib/firebase-config.ts';
import type { Connection } from './cli-auth.ts';

export interface StorageObject {
    name: string;
    size: number;
    /** Base64 MD5 of the bytes, as Cloud Storage reports it. */
    md5Hash: string;
    contentType: string;
    cacheControl: string;
}

export interface Bucket {
    name: string;
    origin: string;
    headers: Record<string, string>;
    /** "fedbook-93c5f.firebasestorage.app" or "the Storage emulator at …", for messages. */
    label: string;
}

export function bucketFor(connection: Connection): Bucket {
    const emulator = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
    const name =
        process.env.FIREBASE_STORAGE_BUCKET ?? firebaseConfig.storageBucket;
    return emulator
        ? {
              name,
              origin: `http://${emulator}`,
              headers: { authorization: 'Bearer owner' },
              label: `the Storage emulator at ${emulator} (${name})`,
          }
        : {
              name,
              origin: 'https://storage.googleapis.com',
              headers: connection.options.headers ?? {},
              label: name,
          };
}

async function failed(what: string, response: Response): Promise<Error> {
    // Error bodies don't hold the token, but keep them short.
    return new Error(
        `${what} failed (${response.status}): ${(await response.text()).slice(0, 300)}`
    );
}

/** Every object whose name starts with prefix, by name. */
export async function listObjects(
    bucket: Bucket,
    prefix: string
): Promise<Map<string, StorageObject>> {
    const found = new Map<string, StorageObject>();
    let pageToken = '';
    do {
        const query = new URLSearchParams({ prefix, maxResults: '1000' });
        if (pageToken) query.set('pageToken', pageToken);
        const response = await fetch(
            `${bucket.origin}/storage/v1/b/${encodeURIComponent(bucket.name)}/o?${query}`,
            { headers: bucket.headers }
        );
        if (!response.ok) throw await failed('Listing the bucket', response);
        const body = (await response.json()) as {
            items?: Partial<StorageObject & { size: string }>[];
            nextPageToken?: string;
        };
        for (const item of body.items ?? [])
            if (item.name)
                found.set(item.name, {
                    name: item.name,
                    size: Number(item.size ?? 0),
                    md5Hash: item.md5Hash ?? '',
                    contentType: item.contentType ?? '',
                    cacheControl: item.cacheControl ?? '',
                });
        pageToken = body.nextPageToken ?? '';
    } while (pageToken);
    return found;
}

/** Uploads bytes as name, replacing any object there (a multipart upload). */
export async function uploadObject(
    bucket: Bucket,
    object: { name: string; contentType: string; cacheControl: string },
    bytes: Uint8Array
): Promise<void> {
    const boundary = `fedbook-${crypto.randomUUID()}`;
    const head = Buffer.from(
        `--${boundary}\r\ncontent-type: application/json; charset=utf-8\r\n\r\n` +
            JSON.stringify(object) +
            `\r\n--${boundary}\r\ncontent-type: ${object.contentType}\r\n\r\n`
    );
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
    const response = await fetch(
        `${bucket.origin}/upload/storage/v1/b/${encodeURIComponent(bucket.name)}/o?uploadType=multipart`,
        {
            method: 'POST',
            headers: {
                ...bucket.headers,
                'content-type': `multipart/related; boundary=${boundary}`,
            },
            body: Buffer.concat([head, bytes, tail]),
        }
    );
    if (!response.ok) throw await failed(`Uploading ${object.name}`, response);
}
