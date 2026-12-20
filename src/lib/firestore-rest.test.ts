import { describe, expect, it, vi } from 'vitest';

import { jsonResponse, target } from '@/test/firestore';
import {
    FirestoreError,
    commit,
    equalQuery,
    fromValue,
    getDocument,
    listDocuments,
    toValue,
} from './firestore-rest';

describe('values', () => {
    it('round-trips strings, numbers, booleans, null, lists and maps', () => {
        const value = {
            s: 'text',
            i: 1500000,
            d: 2.5,
            b: true,
            n: null,
            list: ['a', { nested: [1, 2] }],
            empty: [],
            map: {},
        };
        expect(fromValue(toValue(value))).toEqual(value);
    });

    it('stores whole numbers as integers, as Firestore expects', () => {
        expect(toValue(42)).toEqual({ integerValue: '42' });
        expect(toValue(0.5)).toEqual({ doubleValue: 0.5 });
    });

    it('leaves out undefined fields', () => {
        expect(toValue({ a: 'x', b: undefined })).toEqual({
            mapValue: { fields: { a: { stringValue: 'x' } } },
        });
    });

    it('reads empty lists and maps, and timestamps as ISO text', () => {
        expect(fromValue({ arrayValue: {} })).toEqual([]);
        expect(fromValue({ mapValue: {} })).toEqual({});
        expect(fromValue({ timestampValue: '2026-12-20T00:00:00Z' })).toBe(
            '2026-12-20T00:00:00Z'
        );
    });
});

describe('requests', () => {
    it('lists page by page, with the API key and a field mask', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(
                jsonResponse({
                    documents: [{ name: 'a' }],
                    nextPageToken: 'p2',
                })
            )
            .mockResolvedValueOnce(
                jsonResponse({ documents: [{ name: 'b' }] })
            );
        const docs = await listDocuments(
            { ...target, apiKey: 'public-key' },
            'profiles',
            { fetch, pageSize: 1, mask: ['name', 'order'] }
        );
        expect(docs).toHaveLength(2);
        const urls = fetch.mock.calls.map(([url]) => new URL(url));
        expect(urls[0].pathname).toBe(
            '/v1/projects/demo-project/databases/(default)/documents/profiles'
        );
        expect(urls[0].searchParams.get('key')).toBe('public-key');
        expect(urls[0].searchParams.getAll('mask.fieldPaths')).toEqual([
            'name',
            'order',
        ]);
        expect(urls[1].searchParams.get('pageToken')).toBe('p2');
    });

    it('goes to the emulator when given its origin', async () => {
        const fetch = vi.fn().mockResolvedValue(jsonResponse({}));
        await listDocuments(
            { ...target, origin: 'http://127.0.0.1:8080' },
            'profiles',
            { fetch }
        );
        expect(fetch.mock.calls[0][0]).toMatch(
            /^http:\/\/127\.0\.0\.1:8080\/v1\//
        );
    });

    it('throws a FirestoreError with the status when the rules refuse', async () => {
        const fetch = vi.fn().mockResolvedValue(jsonResponse({}, 403));
        const error = await listDocuments(target, 'profiles', { fetch }).catch(
            (e) => e
        );
        expect(error).toBeInstanceOf(FirestoreError);
        expect(error.status).toBe(403);
    });

    it('returns null for a missing document', async () => {
        const fetch = vi.fn().mockResolvedValue(jsonResponse({}, 404));
        expect(await getDocument(target, 'admins/x', { fetch })).toBeNull();
    });

    it('commits in batches of 500 and fails loudly', async () => {
        const fetch = vi.fn().mockResolvedValue(jsonResponse({}));
        const writes = Array.from({ length: 501 }, (_, i) => ({
            delete: `d${i}`,
        }));
        await commit(target, writes, { fetch });
        expect(fetch).toHaveBeenCalledTimes(2);
        const failing = vi.fn().mockResolvedValue(jsonResponse({}, 404));
        await expect(
            commit(target, writes, { fetch: failing })
        ).rejects.toThrow(/404/);
    });

    it('asks for one field value in a query', () => {
        expect(equalQuery('profiles', 'publishStatus', 'published')).toEqual({
            structuredQuery: {
                from: [{ collectionId: 'profiles' }],
                where: {
                    fieldFilter: {
                        field: { fieldPath: 'publishStatus' },
                        op: 'EQUAL',
                        value: { stringValue: 'published' },
                    },
                },
            },
        });
    });
});
