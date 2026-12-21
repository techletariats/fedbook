import type { MetadataRoute } from 'next';

import { departmentPath, listDepartments } from '@/lib/departments';
import { getDepartmentRows, getProfiles } from '@/lib/profile-store';
import {
    PUBLIC_ROLES,
    ROLE_CHOICE,
    findPath,
    rolePagePath,
    profilePath,
    statesFor,
} from '@/lib/profiles';
import { SITE_URL } from '@/lib/site';

// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

/**
 * /sitemap.xml: home, the find pages, each public role's lists, departments and every profile.
 * Only public roles (PUBLIC_ROLES); getProfiles() already leaves the other roles out.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const everyone = await getProfiles();
    const roles = PUBLIC_ROLES;
    const paths = [
        '/',
        findPath(),
        // /find/<role> only while there's a role to choose; otherwise it redirects to /find.
        ...(ROLE_CHOICE ? roles.map((r) => findPath(r)) : []),
        // Role and state pages only while there's a role to choose; otherwise they redirect to /find.
        ...(ROLE_CHOICE
            ? roles.flatMap((r) => [
                  rolePagePath(r),
                  ...statesFor(everyone, r).map(({ state }) =>
                      rolePagePath(r, state)
                  ),
              ])
            : []),
        '/departments',
        ...listDepartments(everyone, await getDepartmentRows()).map((d) =>
            departmentPath(d.name)
        ),
        ...everyone.map(profilePath),
    ];
    return paths.map((path) => ({ url: new URL(path, SITE_URL).toString() }));
}
