// The Firebase project Fedbook reads profiles from (Jade, 2026-12-06: its own project, not
// Communalists'). Everything here is public: visitors don't log in, and the Firestore rules
// (firestore.rules) allow anyone to read `profiles` and nobody to write from a client.
// Override any value with the NEXT_PUBLIC_ variable next to it, for example to point a preview
// at another project.

export interface FirebaseConfig {
    projectId: string;
    /** Firestore database id. */
    databaseId: string;
    /** Optional browser API key. Firestore's REST API reads public data without one. */
    apiKey: string;
}

const env = (value: string | undefined, fallback: string) =>
    value?.trim() || fallback;

export const firebaseConfig: FirebaseConfig = {
    projectId: env(
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        'fedbook-93c5f'
    ),
    databaseId: env(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID, '(default)'),
    apiKey: env(process.env.NEXT_PUBLIC_FIREBASE_API_KEY, ''),
};

/** The Firestore collection that holds one document per profile, keyed by the profile id. */
export const PROFILES_COLLECTION = 'profiles';
