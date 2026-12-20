import type { MetadataRoute } from 'next';

import { departmentPath, listDepartments } from '@/lib/departments';
import { getDepartmentRows, getProfiles } from '@/lib/profile-store';
import {
    ROLES,
    findPath,
    listPath,
    profilePath,
    statesFor,
    type Role,
} from '@/lib/profiles';
import { SITE_URL } from '@/lib/site';

// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

/** /sitemap.xml: home, the find pages, each role's lists, departments and every profile. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const everyone = await getProfiles();
    const roles = Object.keys(ROLES) as Role[];
    const paths = [
        '/',
        findPath(),
        ...roles.map((r) => findPath(r)),
        ...roles.flatMap((r) => [
            listPath(r),
            ...statesFor(everyone, r).map(({ state }) => listPath(r, state)),
        ]),
        '/departments',
        ...listDepartments(everyone, await getDepartmentRows()).map((d) =>
            departmentPath(d.name)
        ),
        ...everyone.map(profilePath),
    ];
    return paths.map((path) => ({ url: new URL(path, SITE_URL).toString() }));
}
