// Where pages get profiles and departments: Firestore (project in src/lib/firebase-config.ts),
// read on the server without logging in, which the rules allow for published documents only.
// Firestore is the only source (Jade, 2026-12-17): there's no bundled copy to fall back to.
// Each read is cached for an hour across requests, so traffic doesn't reach Firestore, and
// deduplicated within a render. A failed read throws and isn't cached: a page that was rendered
// before keeps its last good copy (Next serves it stale), and one that wasn't shows the error page.
// Approving or unpublishing in /admin refreshes the cache at once (src/app/api/admin/revalidate).
// Vercel previews read production's published profiles, like production.
import { cache } from 'react';
import { unstable_cache } from 'next/cache';

import type { DepartmentRecord } from './department-data';
import type { ProfileRecord } from './profile-data';
import { firebaseConfig } from './firebase-config';
import {
    fetchPublishedDepartments,
    fetchPublishedProfiles,
} from './firestore-profiles';
import { withDerivedFields } from './legacy-fields';
import { findById, newestFirst, type Profile } from './profiles';

/** Seconds a cached copy of Firestore is used before it's fetched again. */
export const PROFILES_REVALIDATE = 3600;
/** For revalidateTag: refreshes profiles and departments together. */
export const PROFILES_TAG = 'profiles';

const key = [firebaseConfig.projectId, firebaseConfig.databaseId];

/**
 * Development only: `FEDBOOK_PROFILES_FIXTURE=<file.json>` (an array of profiles, kept out of git)
 * renders `pnpm dev` from a local snapshot instead of Firestore, for visual QA without reading
 * production. Ignored in every build, so Firestore stays the only source of the site.
 */
async function devFixture(): Promise<ProfileRecord[] | undefined> {
    const file =
        process.env.NODE_ENV === 'development'
            ? process.env.FEDBOOK_PROFILES_FIXTURE
            : undefined;
    if (!file) return undefined;
    const { readFile } = await import('node:fs/promises');
    return JSON.parse(await readFile(file, 'utf8')) as ProfileRecord[];
}

const publishedProfiles = unstable_cache(
    () => fetchPublishedProfiles(firebaseConfig),
    // v2: profiles gained position/employment/caseStatus (2026-12-20). v3: events gained the
    // harm/kind tags the Documented harm score counts (2026-12-20). A new key whenever the stored
    // shape changes, so a copy cached before it is never served.
    ['published-profiles-v3', ...key],
    { revalidate: PROFILES_REVALIDATE, tags: [PROFILES_TAG] }
);

const publishedDepartments = unstable_cache(
    () => fetchPublishedDepartments(firebaseConfig),
    ['published-departments', ...key],
    { revalidate: PROFILES_REVALIDATE, tags: [PROFILES_TAG] }
);

/** Every published profile, newest first. Throws when Firestore can't be read. */
export const getProfiles = cache(async (): Promise<Profile[]> =>
    newestFirst(
        // TEMPORARY (with the derivation in documentToProfile): a cached copy from before
        // `pnpm migrate:fields` gets the new fields too. Remove once production is migrated.
        ((await devFixture()) ?? (await publishedProfiles())).map((p) => {
            const record = { ...p } as Record<string, unknown>;
            withDerivedFields(record);
            return record as unknown as Profile;
        })
    )
);

export async function getProfile(id: string): Promise<Profile | undefined> {
    return findById(await getProfiles(), id);
}

/**
 * Every published department row. Rows are optional extras (a department's page works from its
 * profiles alone), so if they can't be read the pages go without them for this request instead of
 * failing. Nothing is cached then, so the next request tries again.
 */
export const getDepartmentRows = cache(
    async (): Promise<DepartmentRecord[]> => {
        try {
            if (await devFixture()) return [];
            return await publishedDepartments();
        } catch (error) {
            console.warn(
                `Departments: showing pages without their rows, Firestore failed: ${(error instanceof Error ? error.message : String(error)).split(' {')[0]}`
            );
            return [];
        }
    }
);
