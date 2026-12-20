import { describe, expect, it, vi } from 'vitest';

import { fixtureDepartments, fixtureProfiles } from '@/test/fixtures';
import {
    fetchSequence,
    jsonResponse,
    profileDoc,
    published,
    target,
} from '@/test/firestore';
import {
    documentToDepartment,
    documentToProfile,
    fetchPublishedDepartments,
    fetchPublishedProfiles,
    recordToFields,
} from './firestore-profiles';
import { documentName, toValue } from './firestore-rest';

const queryRows = (docs: unknown[]) =>
    jsonResponse(
        docs.length
            ? docs.map((document) => ({ document }))
            : [{ readTime: '2026-12-20T00:00:00Z' }]
    );

describe('documents', () => {
    it('round-trips every profile, with its publication fields kept apart', () => {
        fixtureProfiles().forEach((p, i) => {
            const { profile, meta } = documentToProfile(
                profileDoc(p, published(i))
            );
            expect(profile).toEqual(p);
            expect(meta).toEqual(published(i));
        });
    });

    it('round-trips departments', () => {
        for (const d of fixtureDepartments()) {
            const doc = {
                name: documentName(target, `departments/${d.id}`),
                fields: recordToFields(d, { publishStatus: 'draft' }),
            };
            expect(documentToDepartment(doc).department).toEqual(d);
        }
    });

    it('rejects a document that is not a whole profile', () => {
        const [first] = fixtureProfiles();
        const doc = profileDoc(first);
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
            documentToProfile({
                ...doc,
                fields: { ...doc.fields, publishStatus: toValue('maybe') },
            })
        ).toThrow(/publishStatus/);
        expect(() =>
            documentToProfile({ ...doc, name: `${doc.name}-other` })
        ).toThrow(/id/);
    });
});

describe('the public read', () => {
    it('asks Firestore for published profiles only, so the rules allow it', async () => {
        const [a, b] = fixtureProfiles();
        const fetch = fetchSequence(
            queryRows([
                profileDoc(b, published(1)),
                profileDoc(a, published(0)),
            ])
        );
        const profiles = await fetchPublishedProfiles(target, { fetch });
        expect(profiles.map((p) => p.id)).toEqual([a.id, b.id]);
        const [url, init] = fetch.mock.calls[0];
        expect(url).toMatch(/documents:runQuery$/);
        expect(JSON.parse(init.body).structuredQuery.where).toEqual({
            fieldFilter: {
                field: { fieldPath: 'publishStatus' },
                op: 'EQUAL',
                value: { stringValue: 'published' },
            },
        });
    });

    it('before the migration, shows documents without publishStatus but never drafts', async () => {
        const [a, b] = fixtureProfiles();
        const fetch = fetchSequence(
            queryRows([]),
            jsonResponse({
                documents: [
                    profileDoc(a),
                    profileDoc(b, { publishStatus: 'draft' }),
                ],
            })
        );
        const profiles = await fetchPublishedProfiles(target, { fetch });
        expect(profiles.map((p) => p.id)).toEqual([a.id]);
    });

    it('throws rather than show an empty or broken site', async () => {
        await expect(
            fetchPublishedProfiles(target, {
                fetch: fetchSequence(queryRows([]), jsonResponse({})),
            })
        ).rejects.toThrow(/no published/);
        await expect(
            fetchPublishedProfiles(target, {
                fetch: vi.fn().mockResolvedValue(jsonResponse({}, 503)),
            })
        ).rejects.toThrow(/503/);
        await expect(
            fetchPublishedProfiles(target, {
                fetch: fetchSequence(
                    queryRows([
                        {
                            name: documentName(target, 'profiles/x-y'),
                            fields: { publishStatus: toValue('published') },
                        },
                    ])
                ),
            })
        ).rejects.toThrow(/x-y/);
    });

    it('reads published departments, A to Z, and allows none', async () => {
        const [a, b] = fixtureDepartments();
        const doc = (d: typeof a) => ({
            name: documentName(target, `departments/${d.id}`),
            fields: recordToFields(d, { publishStatus: 'published' }),
        });
        const fetch = fetchSequence(queryRows([doc(b), doc(a)]));
        expect(
            (await fetchPublishedDepartments(target, { fetch })).map(
                (d) => d.id
            )
        ).toEqual(
            [a, b].sort((x, y) => x.name.localeCompare(y.name)).map((d) => d.id)
        );
        expect(
            await fetchPublishedDepartments(target, {
                fetch: fetchSequence(queryRows([])),
            })
        ).toEqual([]);
    });
});
