// The Storage rules (storage.rules), against the emulators. Skipped unless
// FIREBASE_STORAGE_EMULATOR_HOST is set: run `pnpm test:rules`, which starts the Firestore and
// Storage emulators (they need Java) and runs this. The admin check reads Firestore, so an admin
// document is set up there past the rules ("Bearer owner"). The emulator takes unsigned ID tokens.
import { beforeAll, describe, expect, it } from 'vitest';

import { commit, documentName, toFields } from '@/lib/firestore-rest';
import { storageObjectUrl, storageUrl } from '@/lib/photos';

const host = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT ?? 'demo-fedbook';
const config = {
    storageOrigin: `http://${host}`,
    storageBucket: `${projectId}.appspot.com`,
};
const firestore = {
    projectId,
    databaseId: '(default)',
    origin: `http://${firestoreHost}`,
};

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const as = (uid: string) =>
    `Firebase ${b64({ alg: 'none' })}.${b64({
        sub: uid,
        user_id: uid,
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
        auth_time: Math.floor(Date.now() / 1000),
        firebase: { sign_in_provider: 'password' },
    })}.`;
const admin = as('storage-admin-uid');
const stranger = as('storage-stranger-uid');

// Fresh names each run, so a run never meets the last one's uploads.
const run = Math.random().toString(16).slice(2, 10);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);

function upload(
    path: string,
    auth: string | null,
    body: Uint8Array = jpeg,
    contentType = 'image/jpeg'
) {
    const url = `${config.storageOrigin}/v0/b/${config.storageBucket}/o?name=${encodeURIComponent(path)}`;
    return fetch(url, {
        method: 'POST',
        headers: {
            'content-type': contentType,
            ...(auth ? { authorization: auth } : {}),
        },
        body: Buffer.from(body),
    });
}
const get = (path: string, auth: string | null = null) =>
    fetch(storageUrl(path, config), {
        headers: auth ? { authorization: auth } : {},
    });
const remove = (path: string, auth: string | null) =>
    fetch(storageObjectUrl(path, config), {
        method: 'DELETE',
        headers: auth ? { authorization: auth } : {},
    });
const list = (prefix: string, auth: string | null) =>
    fetch(
        `${config.storageOrigin}/v0/b/${config.storageBucket}/o?prefix=${encodeURIComponent(prefix)}&delimiter=%2F`,
        { headers: auth ? { authorization: auth } : {} }
    );

describe.skipIf(!host || !firestoreHost)('storage.rules', () => {
    beforeAll(async () => {
        await commit(
            firestore,
            [
                {
                    update: {
                        name: documentName(
                            firestore,
                            'admins/storage-admin-uid'
                        ),
                        fields: toFields({ role: 'owner' }) as never,
                    },
                },
            ],
            { headers: { authorization: 'Bearer owner' } }
        );
    });

    it('lets an admin upload a headshot and a media photo, and anyone fetch them', async () => {
        for (const path of [
            `profiles/jane-doe-${run}.jpg`,
            `profiles/media/jane-doe-${run}.jpg`,
        ]) {
            expect((await upload(path, admin)).status).toBe(200);
            const response = await get(path);
            expect(response.status).toBe(200);
            expect(new Uint8Array(await response.arrayBuffer())).toEqual(jpeg);
        }
    });

    it('takes PNG and WebP too', async () => {
        expect(
            (await upload(`profiles/a-${run}.png`, admin, jpeg, 'image/png'))
                .status
        ).toBe(200);
        expect(
            (
                await upload(
                    `profiles/media/a-${run}.webp`,
                    admin,
                    jpeg,
                    'image/webp'
                )
            ).status
        ).toBe(200);
    });

    it('refuses uploads from visitors and from signed-in users who aren’t admins', async () => {
        expect((await upload(`profiles/v-${run}.jpg`, null)).status).toBe(403);
        expect((await upload(`profiles/s-${run}.jpg`, stranger)).status).toBe(
            403
        );
        expect(
            (await upload(`profiles/media/s-${run}.jpg`, stranger)).status
        ).toBe(403);
    });

    it('never replaces a photo that’s there', async () => {
        const path = `profiles/keep-${run}.jpg`;
        expect((await upload(path, admin)).status).toBe(200);
        expect(
            (await upload(path, admin, new Uint8Array([0xff, 0xd8, 9]))).status
        ).toBe(403);
        expect(new Uint8Array(await (await get(path)).arrayBuffer())).toEqual(
            jpeg
        );
    });

    it('refuses what isn’t a photo, a big file, or a name the profile checks refuse', async () => {
        expect(
            (await upload(`profiles/x-${run}.jpg`, admin, jpeg, 'text/html'))
                .status
        ).toBe(403);
        expect(
            (await upload(`profiles/x-${run}.gif`, admin, jpeg, 'image/gif'))
                .status
        ).toBe(403);
        expect(
            (
                await upload(
                    `profiles/big-${run}.jpg`,
                    admin,
                    new Uint8Array(600_001)
                )
            ).status
        ).toBe(403);
        expect(
            (
                await upload(
                    `profiles/ok-${run}.jpg`,
                    admin,
                    new Uint8Array(600_000)
                )
            ).status
        ).toBe(200);
        expect((await upload(`profiles/Jane_${run}.jpg`, admin)).status).toBe(
            403
        );
        expect(
            (
                await upload(
                    `profiles/empty-${run}.jpg`,
                    admin,
                    new Uint8Array(0)
                )
            ).status
        ).toBe(403);
    });

    it('keeps everything outside the photo folders closed', async () => {
        expect((await upload(`other/a-${run}.jpg`, admin)).status).toBe(403);
        expect(
            (await upload(`profiles/media/deeper/a-${run}.jpg`, admin)).status
        ).toBe(403);
        expect((await get(`other/a-${run}.jpg`)).status).toBe(403);
    });

    it('lets only admins list or delete', async () => {
        expect((await list('profiles/', null)).status).toBe(403);
        expect((await list('profiles/media/', stranger)).status).toBe(403);
        expect((await list('profiles/', admin)).status).toBe(200);

        const path = `profiles/gone-${run}.jpg`;
        expect((await upload(path, admin)).status).toBe(200);
        expect((await remove(path, null)).status).toBe(403);
        expect((await remove(path, stranger)).status).toBe(403);
        expect((await remove(path, admin)).status).toBe(204);
        expect((await get(path)).status).toBe(404);
    });
});
