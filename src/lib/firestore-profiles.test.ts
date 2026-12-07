import { describe, expect, it, vi } from 'vitest';

import {
    documentName,
    documentToProfile,
    documentsToProfiles,
    fetchFirestoreProfiles,
    fromValue,
    listDocuments,
    profileToFields,
    toValue,
    withFallback,
    type FirestoreDocument,
} from './firestore-profiles';
import { bundledProfiles, type Profile } from './profiles';

const target = { projectId: 'demo-project', databaseId: '(default)' };
const docFor = (profile: Profile, order: number): FirestoreDocument => ({
    name: `${documentName(target, `profiles/${profile.id}`)}`,
    fields: profileToFields(profile, order),
});

const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status });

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

    it('reads an empty Firestore list or map', () => {
        expect(fromValue({ arrayValue: {} })).toEqual([]);
        expect(fromValue({ mapValue: {} })).toEqual({});
    });
});

describe('profiles as documents', () => {
    it('round-trips every bundled profile exactly', () => {
        const profiles = bundledProfiles();
        const docs = profiles.map(docFor);
        expect(documentsToProfiles(docs)).toEqual(profiles);
    });

    it('keeps the source order, not the id order Firestore lists in', () => {
        const profiles = bundledProfiles().slice(0, 5);
        const docs = profiles
            .map(docFor)
            .sort((a, b) => a.name.localeCompare(b.name))
            .reverse();
        expect(documentsToProfiles(docs).map((p) => p.id)).toEqual(
            profiles.map((p) => p.id)
        );
    });

    it('does not add the order field to the profile', () => {
        const [first] = bundledProfiles();
        const { profile, order } = documentToProfile(docFor(first, 7));
        expect(order).toBe(7);
        expect(profile).not.toHaveProperty('order');
    });

    it('rejects a document that is not a whole profile', () => {
        const [first] = bundledProfiles();
        const doc = docFor(first, 0);
        const noName = { ...doc.fields };
        delete noName.name;
        expect(() => documentToProfile({ ...doc, fields: noName })).toThrow(
            /name/
        );
        expect(() =>
            documentToProfile({
                ...doc,
                fields: { ...doc.fields, role: toValue('sheriffs') },
            })
        ).toThrow(/role/);
        expect(() =>
            documentToProfile({ ...doc, name: `${doc.name}-other` })
        ).toThrow(/id/);
    });
});

describe('reading Firestore', () => {
    it('follows page tokens and adds the API key when there is one', async () => {
        const [a, b] = bundledProfiles();
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(
                jsonResponse({ documents: [docFor(a, 0)], nextPageToken: 'p2' })
            )
            .mockResolvedValueOnce(jsonResponse({ documents: [docFor(b, 1)] }));
        const docs = await listDocuments(
            { ...target, apiKey: 'public-key' },
            'profiles',
            { fetch, pageSize: 1 }
        );
        expect(docs).toHaveLength(2);
        const urls = fetch.mock.calls.map(([url]) => new URL(url));
        expect(urls[0].pathname).toBe(
            '/v1/projects/demo-project/databases/(default)/documents/profiles'
        );
        expect(urls[0].searchParams.get('key')).toBe('public-key');
        expect(urls[1].searchParams.get('pageToken')).toBe('p2');
    });

    it('throws on an error response', async () => {
        const fetch = vi.fn().mockResolvedValue(jsonResponse({}, 403));
        await expect(
            fetchFirestoreProfiles(target, 'profiles', { fetch })
        ).rejects.toThrow(/403/);
    });

    it('throws when the collection is empty', async () => {
        const fetch = vi.fn().mockResolvedValue(jsonResponse({}));
        await expect(
            fetchFirestoreProfiles(target, 'profiles', { fetch })
        ).rejects.toThrow(/empty/);
    });
});

describe('fallback', () => {
    it('uses Firestore when it answers', async () => {
        const profiles = bundledProfiles().slice(0, 2);
        const fetch = vi
            .fn()
            .mockResolvedValue(
                jsonResponse({ documents: profiles.map(docFor) })
            );
        const result = await withFallback(
            () => fetchFirestoreProfiles(target, 'profiles', { fetch }),
            bundledProfiles
        );
        expect(result.from).toBe('firestore');
        expect(result.value).toEqual(profiles);
    });

    it('uses the bundled profiles when Firestore is unreachable', async () => {
        const fetch = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
        const onError = vi.fn();
        const result = await withFallback(
            () => fetchFirestoreProfiles(target, 'profiles', { fetch }),
            bundledProfiles,
            onError
        );
        expect(result.from).toBe('bundled');
        expect(result.value).toEqual(bundledProfiles());
        expect(onError).toHaveBeenCalledOnce();
    });

    it('uses the bundled profiles when a document is malformed', async () => {
        const fetch = vi.fn().mockResolvedValue(
            jsonResponse({
                documents: [
                    { name: documentName(target, 'profiles/x-y'), fields: {} },
                ],
            })
        );
        const result = await withFallback(
            () => fetchFirestoreProfiles(target, 'profiles', { fetch }),
            bundledProfiles
        );
        expect(result.from).toBe('bundled');
    });
});
