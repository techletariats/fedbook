'use client';

// Who's signed in to /admin, and the requests they make. Firebase Auth (email and password, one
// user: Jade, created by hand in the console) runs in the browser only. Firestore is read and
// written over REST with the admin's ID token, so the rules decide what's allowed: an admin is
// anyone with a document at admins/<uid>, which only `pnpm admin:add` can create. Photos are
// uploaded to Cloud Storage with the Firebase SDK, as the same user, so storage.rules decide.
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react';
import {
    onIdTokenChanged,
    signInWithEmailAndPassword,
    signOut as firebaseSignOut,
    type User,
} from '@firebase/auth';
import {
    connectStorageEmulator,
    getStorage,
    ref,
    uploadBytes,
    type FirebaseStorage,
} from '@firebase/storage';

import { firebaseConfig } from '@/lib/firebase-config';
import { commit, type RequestOptions, type Write } from '@/lib/firestore-rest';
import { rememberAdmin } from '@/lib/admin-nav';
import { PHOTO_CACHE_CONTROL } from '@/lib/photos';
import { adminAuth, firebaseApp, isAdmin } from './firebase-auth';

let storage: FirebaseStorage | null = null;

function adminStorage(): FirebaseStorage {
    if (storage) return storage;
    storage = getStorage(firebaseApp(), `gs://${firebaseConfig.storageBucket}`);
    const emulator = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST;
    if (emulator) {
        const [host, port] = emulator.split(':');
        connectStorageEmulator(storage, host, Number(port));
    }
    return storage;
}

type SessionState =
    | { kind: 'loading' }
    | { kind: 'unconfigured' }
    | { kind: 'signed-out' }
    | { kind: 'not-admin'; user: User }
    | { kind: 'admin'; user: User };

export interface AdminSession {
    user: User;
    /** Options for a Firestore REST call as this admin. */
    authorized: () => Promise<RequestOptions>;
    /**
     * Applies writes, then asks the site to drop its cached copy so the change shows at once.
     * Returns a note when the refresh failed (the change is saved and shows within the hour).
     */
    save: (writes: Write[]) => Promise<string | null>;
    /** Asks the site to drop its cached copy of Firestore. True when it worked. */
    refresh: () => Promise<boolean>;
    /**
     * Uploads a photo to Cloud Storage at path (profiles/<file> or profiles/media/<file>), cached
     * for a year. The rules refuse a name that's taken, so give it a new one (uploadName()).
     */
    upload: (path: string, file: Blob, contentType: string) => Promise<void>;
    signOut: () => Promise<void>;
}

const SessionContext = createContext<AdminSession | null>(null);
const StateContext = createContext<{
    state: SessionState;
    signIn: (email: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
} | null>(null);

/** The signed-in admin. Only inside <AdminGate>. */
export function useAdmin(): AdminSession {
    const session = useContext(SessionContext);
    if (!session) throw new Error('useAdmin outside <AdminGate>');
    return session;
}

export function useSessionState() {
    const value = useContext(StateContext);
    if (!value)
        throw new Error('useSessionState outside <AdminSessionProvider>');
    return value;
}

export function AdminSessionProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<SessionState>(() =>
        firebaseConfig.apiKey ? { kind: 'loading' } : { kind: 'unconfigured' }
    );

    useEffect(() => {
        if (!firebaseConfig.apiKey) return;
        return onIdTokenChanged(adminAuth(), async (user) => {
            if (!user) {
                rememberAdmin(null);
                return setState({ kind: 'signed-out' });
            }
            setState((current) =>
                current.kind === 'admin' && current.user.uid === user.uid
                    ? { kind: 'admin', user }
                    : { kind: 'loading' }
            );
            const admin = await isAdmin(user);
            // Tells the header's Admin link (src/components/admin-nav-link.tsx) to look.
            rememberAdmin(admin ? user.uid : null);
            setState({ kind: admin ? 'admin' : 'not-admin', user });
        });
    }, []);

    const signIn = useCallback(async (email: string, password: string) => {
        await signInWithEmailAndPassword(adminAuth(), email, password);
    }, []);
    const signOut = useCallback(() => firebaseSignOut(adminAuth()), []);

    const user = state.kind === 'admin' ? state.user : null;
    const session = useMemo<AdminSession | null>(() => {
        if (!user) return null;
        const authorized = async (): Promise<RequestOptions> => ({
            headers: { authorization: `Bearer ${await user.getIdToken()}` },
        });
        const refresh = async () => {
            try {
                const response = await fetch('/api/admin/revalidate', {
                    method: 'POST',
                    ...(await authorized()),
                });
                return response.ok;
            } catch {
                return false;
            }
        };
        return {
            user,
            authorized,
            refresh,
            signOut,
            upload: async (path, file, contentType) => {
                adminAuth();
                await uploadBytes(ref(adminStorage(), path), file, {
                    contentType,
                    cacheControl: PHOTO_CACHE_CONTROL,
                });
            },
            save: async (writes) => {
                await commit(firebaseConfig, writes, await authorized());
                return (await refresh())
                    ? null
                    : 'Saved. The public site will show it within the hour (it couldn’t be refreshed now).';
            },
        };
    }, [user, signOut]);

    return (
        <StateContext.Provider value={{ state, signIn, signOut }}>
            <SessionContext.Provider value={session}>
                {children}
            </SessionContext.Provider>
        </StateContext.Provider>
    );
}
