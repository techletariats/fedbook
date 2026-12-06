import type { MetadataRoute } from 'next';

import {
    ROLES,
    allProfiles,
    findPath,
    listPath,
    profilePath,
    statesFor,
    type Role,
} from '@/lib/profiles';
import { SITE_URL } from '@/lib/site';

/** /sitemap.xml: home, the find pages, each role's lists and every profile. */
export default function sitemap(): MetadataRoute.Sitemap {
    const everyone = allProfiles();
    const roles = Object.keys(ROLES) as Role[];
    const paths = [
        '/',
        findPath(),
        ...roles.map((r) => findPath(r)),
        ...roles.flatMap((r) => [
            listPath(r),
            ...statesFor(everyone, r).map(({ state }) => listPath(r, state)),
        ]),
        ...everyone.map(profilePath),
    ];
    return paths.map((path) => ({ url: new URL(path, SITE_URL).toString() }));
}
