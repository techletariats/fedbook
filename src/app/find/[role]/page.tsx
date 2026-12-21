import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';

import { FindView } from '@/components/find-view';
import { filtersToQuery, parseFilters } from '@/lib/filters';
import {
    PUBLIC_ROLES,
    ROLE_CHOICE,
    ROLES,
    isPublicRole,
    isRole,
    type Role,
} from '@/lib/profiles';

// One role's search, /find/<role>. Only while visitors can choose a role (ROLE_CHOICE, two or more
// PUBLIC_ROLES). Police only for now (Jade, 2026-12-20: "The find page just becomes the find
// page"), so /find/<role> for any known role (/find/police, /find/judges…) 308-redirects to
// /find, keeping the search and the filters, and old links still land somewhere useful. Anything
// else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
    return (Object.keys(ROLES) as Role[]).map((role) => ({ role }));
}

export async function generateMetadata(
    props: PageProps<'/find/[role]'>
): Promise<Metadata> {
    const { role } = await props.params;
    if (!ROLE_CHOICE || !isPublicRole(role)) return {};
    return {
        title: `Find ${ROLES[role].label.toLowerCase()}`,
        description: `Search every ${ROLES[role].singular} on Fedbook by name, department or keyword, and filter by state, status or topic.`,
        alternates: { canonical: `/find/${role}` },
    };
}

export default async function FindRolePage(props: PageProps<'/find/[role]'>) {
    const { role } = await props.params;
    if (!isRole(role)) notFound();
    const searchParams = await props.searchParams;
    if (!ROLE_CHOICE || !PUBLIC_ROLES.includes(role)) {
        const query = filtersToQuery(parseFilters(searchParams));
        permanentRedirect(query ? `/find?${query}` : '/find');
    }
    return <FindView role={role} searchParams={searchParams} />;
}
