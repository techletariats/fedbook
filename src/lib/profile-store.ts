// Where pages get profiles: Firestore (project in src/lib/firebase-config.ts), read on the
// server without logging in, which the public-read rule allows. Cached for an hour across
// requests, so traffic doesn't reach Firestore, and deduplicated within a render. If Firestore
// can't be reached, pages use the bundled src/data/profiles.json instead. Vercel previews always
// use the bundled file, so a pull request shows its own profiles before they're imported.
// In production, profiles that are in the bundled file but not in the cached copy are added, so new
// people show everywhere as soon as the site deploys.
import { cache } from 'react';
import { unstable_cache } from 'next/cache';

import { PROFILES_COLLECTION, firebaseConfig } from './firebase-config';
import { fetchFirestoreProfiles, withFallback } from './firestore-profiles';
import {
    bundledProfiles,
    findById,
    newestFirst,
    withNewlyBundled,
    type Profile,
} from './profiles';

/** Seconds a cached copy of Firestore's profiles is used before it's fetched again. */
export const PROFILES_REVALIDATE = 3600;
/** For revalidateTag, to refresh the profiles before the hour is up. */
export const PROFILES_TAG = 'profiles';

// Throws on failure, so a failed read isn't cached and the next request tries again.
const firestoreProfiles = unstable_cache(
    () => fetchFirestoreProfiles(firebaseConfig, PROFILES_COLLECTION),
    ['firestore-profiles', firebaseConfig.projectId, firebaseConfig.databaseId],
    { revalidate: PROFILES_REVALIDATE, tags: [PROFILES_TAG] }
);

// After a failure, this server instance skips Firestore for a while, so an outage doesn't make
// every request wait for it.
const RETRY_AFTER_MS = 5 * 60 * 1000;
let failedAt = -Infinity;

/** Every profile, newest first. */
export const getProfiles = cache(async (): Promise<Profile[]> => {
    if (process.env.VERCEL_ENV === 'preview')
        return newestFirst(bundledProfiles());
    if (Date.now() - failedAt < RETRY_AFTER_MS)
        return newestFirst(bundledProfiles());
    const { value } = await withFallback(
        firestoreProfiles,
        bundledProfiles,
        (error) => {
            failedAt = Date.now();
            console.warn(
                `Profiles: using the bundled copy, Firestore failed: ${error instanceof Error ? error.message : String(error)}`
            );
        }
    );
    return newestFirst(withNewlyBundled(value, bundledProfiles()));
});

export async function getProfile(id: string): Promise<Profile | undefined> {
    return findById(await getProfiles(), id);
}
