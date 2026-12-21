// The Firebase project Fedbook reads profiles from (Jade, 2026-12-06: its own project, not
// Communalists'). Everything here is public: visitors don't log in, and the Firestore rules
// (firestore.rules) let anyone read published profiles and departments, and only admins anything
// else. The photos are in Cloud Storage (storage.rules: anyone may fetch one, only admins upload). Override any value with the NEXT_PUBLIC_ variable next to it, for example to point a local
// dev server at the emulators. Node runs this file directly, so use only erasable TypeScript.

export interface FirebaseConfig {
    projectId: string;
    /** Firestore database id. */
    databaseId: string;
    /**
     * The web app's browser API key. Public by design (it names the project; the rules guard the
     * data). Firestore's REST API reads public data without one; the admin sign-in needs it.
     */
    apiKey: string;
    authDomain: string;
    /** Firestore's address: Google's, or the emulator's when one is set. */
    origin?: string;
    /** The Auth emulator, like http://127.0.0.1:9099, or empty. */
    authEmulator: string;
    /** The Cloud Storage bucket that holds the photos (storage.rules guards it). */
    storageBucket: string;
    /** Firebase Storage's address: Google's, or the emulator's when one is set. */
    storageOrigin: string;
}

const env = (value: string | undefined, fallback: string) =>
    value?.trim() || fallback;

const projectId = env(
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    'fedbook-93c5f'
);
const firestoreEmulator = env(
    process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST,
    ''
);
const authEmulator = env(
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST,
    ''
);
const storageEmulator = env(
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST,
    ''
);

export const firebaseConfig: FirebaseConfig = {
    projectId,
    databaseId: env(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID, '(default)'),
    // The browser API key of the "Fedbook" web app (registered 2026-12-20). Firebase web keys
    // are public identifiers, not secrets: access is controlled by firestore.rules and Auth.
    apiKey: env(
        process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
        'AIzaSyC-LpLiE6ONuoNYSIgofSD9Nc2l_MDM1Xo'
    ),
    authDomain: env(
        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        `${projectId}.firebaseapp.com`
    ),
    ...(firestoreEmulator ? { origin: `http://${firestoreEmulator}` } : {}),
    authEmulator: authEmulator ? `http://${authEmulator}` : '',
    // The project's default bucket, created when Storage was turned on (2026-12-21).
    storageBucket: env(
        process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
        `${projectId}.firebasestorage.app`
    ),
    storageOrigin: storageEmulator
        ? `http://${storageEmulator}`
        : 'https://firebasestorage.googleapis.com',
};
