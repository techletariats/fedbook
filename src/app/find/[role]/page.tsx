import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { FindView } from '@/components/find-view';
import { ROLES, isRole, type Role } from '@/lib/profiles';

// /find/police, /find/politicians, /find/prosecutors, /find/judges. Anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
    return (Object.keys(ROLES) as Role[]).map((role) => ({ role }));
}

export async function generateMetadata(
    props: PageProps<'/find/[role]'>
): Promise<Metadata> {
    const { role } = await props.params;
    if (!isRole(role)) return {};
    return {
        title: `Find ${ROLES[role].label.toLowerCase()}`,
        description: `Search every ${ROLES[role].singular} on Fedbook by name, department or keyword, and filter by state, status or topic.`,
        alternates: { canonical: `/find/${role}` },
    };
}

/** One role's search, with the same filters as /find (the role is the path). */
export default async function FindRolePage(props: PageProps<'/find/[role]'>) {
    const { role } = await props.params;
    if (!isRole(role)) notFound();
    return <FindView role={role} searchParams={await props.searchParams} />;
}
