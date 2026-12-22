'use client';

// The Firebase app and Auth instance the browser shares, and the admin check. Used by the /admin
// session and, loaded on demand, by the header's Admin link (src/components/admin-nav-link.tsx).
// Kept apart from admin-session.tsx so the header doesn't pull in Cloud Storage.
import { getApps, initializeApp } from '@firebase/app';
import {
    connectAuthEmulator,
    getAuth,
    type Auth,
    type User,
} from '@firebase/auth';

import { firebaseConfig } from '@/lib/firebase-config';
import { getDocument } from '@/lib/firestore-rest';
import { ADMINS } from '@/lib/firestore-profiles';

let auth: Auth | null = null;

export const firebaseApp = () =>
    getApps()[0] ??
    initializeApp({
        apiKey: firebaseConfig.apiKey,
        authDomain: firebaseConfig.authDomain,
        projectId: firebaseConfig.projectId,
        storageBucket: firebaseConfig.storageBucket,
    });

export function adminAuth(): Auth {
    if (auth) return auth;
    auth = getAuth(firebaseApp());
    if (firebaseConfig.authEmulator)
        connectAuthEmulator(auth, firebaseConfig.authEmulator, {
            disableWarnings: true,
        });
    return auth;
}

/** True when the user has a document at admins/<uid> (only its presence counts). */
export async function isAdmin(user: User): Promise<boolean> {
    const token = await user.getIdToken();
    const doc = await getDocument(firebaseConfig, `${ADMINS}/${user.uid}`, {
        headers: { authorization: `Bearer ${token}` },
    }).catch(() => null);
    return doc !== null;
}
