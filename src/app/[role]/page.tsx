import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { RoleList } from '@/components/role-list';
import { ROLES, isRole, type Role } from '@/lib/profiles';

// /police, /judges, /prosecutors, /politicians. Anything else is a 404.
export const dynamicParams = false;
// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

export function generateStaticParams() {
    return (Object.keys(ROLES) as Role[]).map((role) => ({ role }));
}

export async function generateMetadata(
    props: PageProps<'/[role]'>
): Promise<Metadata> {
    const { role } = await props.params;
    if (!isRole(role)) return {};
    return {
        title: ROLES[role].label,
        description: `Every ${ROLES[role].singular} on Fedbook, with the news, video and records each profile is based on.`,
        alternates: { canonical: `/${role}` },
    };
}

export default async function RolePage(props: PageProps<'/[role]'>) {
    const { role } = await props.params;
    if (!isRole(role)) notFound();
    return <RoleList role={role} />;
}
