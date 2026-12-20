// The Firestore rules (firestore.rules), against the emulator. Skipped unless FIRESTORE_EMULATOR_HOST
// is set: run `pnpm test:rules`, which starts the emulator (it needs Java) and runs this.
// Talks REST like the site: "Bearer owner" sets up data past the rules, and the emulator takes
// unsigned ID tokens for signed-in users.
import { beforeAll, describe, expect, it } from 'vitest';

import { fixtureProfiles } from '@/test/fixtures';
import { recordToFields } from '@/lib/firestore-profiles';
import {
    commit,
    documentName,
    getDocument,
    listDocuments,
    queryEqual,
    toFields,
    type FirestoreTarget,
    type RequestOptions,
} from '@/lib/firestore-rest';
import { transitionWrite } from '@/lib/publication';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT ?? 'demo-fedbook';
const target: FirestoreTarget = {
    projectId,
    databaseId: '(default)',
    origin: `http://${host}`,
};

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const as = (uid: string): RequestOptions => ({
    headers: {
        authorization: `Bearer ${b64({ alg: 'none' })}.${b64({
            sub: uid,
            user_id: uid,
            iss: `https://securetoken.google.com/${projectId}`,
            aud: projectId,
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + 3600,
            auth_time: Math.floor(Date.now() / 1000),
            firebase: { sign_in_provider: 'password' },
        })}.`,
    },
});
const owner: RequestOptions = { headers: { authorization: 'Bearer owner' } };
const anyone: RequestOptions = {};
const admin = as('admin-uid');
const stranger = as('stranger-uid');

const [published, draft] = fixtureProfiles();
const doc = (path: string, fields: object) => ({
    update: { name: documentName(target, path), fields: fields as never },
});

const refused = (p: Promise<unknown>) =>
    expect(p).rejects.toMatchObject({ status: 403 });

describe.skipIf(!host)('firestore.rules', () => {
    beforeAll(async () => {
        await fetch(
            `http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
            { method: 'DELETE' }
        );
        await commit(
            target,
            [
                doc(
                    `profiles/${published.id}`,
                    recordToFields(published, { publishStatus: 'published' })
                ),
                doc(
                    `profiles/${draft.id}`,
                    recordToFields(draft, { publishStatus: 'draft' })
                ),
                doc(
                    'departments/a-dept',
                    toFields({ id: 'a-dept', publishStatus: 'draft' })
                ),
                doc('admins/admin-uid', toFields({ role: 'owner' })),
            ],
            owner
        );
    });

    it('lets anyone list published profiles, with the query the site makes', async () => {
        const docs = await queryEqual(
            target,
            'profiles',
            'publishStatus',
            'published',
            anyone
        );
        expect(docs.map((d) => d.name.split('/').pop())).toEqual([
            published.id,
        ]);
    });

    it('refuses the public an unfiltered list, a draft, or another query', async () => {
        await refused(listDocuments(target, 'profiles', anyone));
        await refused(getDocument(target, `profiles/${draft.id}`, anyone));
        await refused(
            queryEqual(target, 'profiles', 'publishStatus', 'draft', anyone)
        );
        await refused(listDocuments(target, 'departments', anyone));
        expect(
            await getDocument(target, `profiles/${published.id}`, anyone)
        ).not.toBeNull();
    });

    it('treats a signed-in non-admin like the public', async () => {
        await refused(getDocument(target, `profiles/${draft.id}`, stranger));
        await refused(listDocuments(target, 'profiles', stranger));
        await refused(
            commit(
                target,
                [
                    transitionWrite(
                        target,
                        'profiles',
                        draft.id,
                        'draft',
                        'approve',
                        'now'
                    ),
                ],
                stranger
            )
        );
    });

    it('lets an admin read everything and approve a draft', async () => {
        expect(await listDocuments(target, 'profiles', admin)).toHaveLength(2);
        expect(await listDocuments(target, 'departments', admin)).toHaveLength(
            1
        );
        await commit(
            target,
            [
                transitionWrite(
                    target,
                    'profiles',
                    draft.id,
                    'draft',
                    'approve',
                    'now',
                    5
                ),
            ],
            admin
        );
        expect(
            await queryEqual(
                target,
                'profiles',
                'publishStatus',
                'published',
                anyone
            )
        ).toHaveLength(2);
    });

    it('refuses an admin an unknown status or a mismatched id', async () => {
        await refused(
            commit(
                target,
                [
                    doc(
                        `profiles/${draft.id}`,
                        recordToFields(draft, {
                            publishStatus: 'live' as never,
                        })
                    ),
                ],
                admin
            )
        );
        await refused(
            commit(
                target,
                [
                    doc(
                        'profiles/someone-else',
                        recordToFields(draft, { publishStatus: 'draft' })
                    ),
                ],
                admin
            )
        );
    });

    it('keeps revisions to admins', async () => {
        await commit(
            target,
            [doc(`revisions/${published.id}`, recordToFields(published, {}))],
            admin
        );
        await refused(getDocument(target, `revisions/${published.id}`, anyone));
        await refused(
            getDocument(target, `revisions/${published.id}`, stranger)
        );
    });

    it('lets each user read only their own admin document, and nobody write one', async () => {
        expect(
            await getDocument(target, 'admins/admin-uid', admin)
        ).not.toBeNull();
        await refused(getDocument(target, 'admins/admin-uid', stranger));
        await refused(getDocument(target, 'admins/stranger-uid', anyone));
        await refused(
            commit(
                target,
                [doc('admins/stranger-uid', toFields({ role: 'owner' }))],
                stranger
            )
        );
        await refused(
            commit(
                target,
                [doc('admins/admin-uid', toFields({ role: 'x' }))],
                admin
            )
        );
    });
});
