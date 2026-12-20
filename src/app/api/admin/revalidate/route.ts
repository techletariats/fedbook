import { revalidatePath, revalidateTag } from 'next/cache';

import { firebaseConfig } from '@/lib/firebase-config';
import { getDocument } from '@/lib/firestore-rest';
import { ADMINS } from '@/lib/firestore-profiles';
import { googleKeys, verifyIdToken } from '@/lib/id-token';
import { PROFILES_TAG } from '@/lib/profile-store';

// POST /api/admin/revalidate with `Authorization: Bearer <Firebase ID token>`: drops the site's
// cached copy of Firestore so an approval, edit or unpublish shows at once instead of within the
// hour. Admins only. There's no server key: the token's signature is checked against Google's
// public keys, and admins/<uid> is read with the admin's own token, which the rules allow only for
// that admin's own document.

export async function POST(request: Request) {
    const token = request.headers
        .get('authorization')
        ?.match(/^Bearer (\S+)$/)?.[1];
    if (!token)
        return Response.json({ error: 'Sign in first' }, { status: 401 });

    let uid: string;
    try {
        uid = (
            await verifyIdToken(token, {
                projectId: firebaseConfig.projectId,
                keys: googleKeys,
                // Only when this server itself talks to the Auth emulator (local testing).
                unsigned: !!process.env.FIREBASE_AUTH_EMULATOR_HOST,
            })
        ).sub;
    } catch {
        return Response.json({ error: 'Sign in again' }, { status: 401 });
    }

    const admin = await getDocument(firebaseConfig, `${ADMINS}/${uid}`, {
        headers: { authorization: `Bearer ${token}` },
    }).catch(() => null);
    if (!admin)
        return Response.json({ error: 'Not an admin' }, { status: 403 });

    // Expire at once: after an unpublish, nobody should be served the old copy.
    revalidateTag(PROFILES_TAG, { expire: 0 });
    revalidatePath('/', 'layout');
    return Response.json({ revalidated: true });
}
