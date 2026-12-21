import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { RoleList } from '@/components/role-list';
import { PUBLIC_ROLES, ROLES, isPublicRole } from '@/lib/profiles';

// /police, and any other role in PUBLIC_ROLES. Anything else is a 404, including the roles that
// aren't public for now (/judges, /prosecutors, /politicians).
export const dynamicParams = false;
// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

export function generateStaticParams() {
    return PUBLIC_ROLES.map((role) => ({ role }));
}

export async function generateMetadata(
    props: PageProps<'/[role]'>
): Promise<Metadata> {
    const { role } = await props.params;
    if (!isPublicRole(role)) return {};
    return {
        title: ROLES[role].label,
        description: `Every ${ROLES[role].singular} on Fedbook, with the news, video and records each profile is based on.`,
        alternates: { canonical: `/${role}` },
    };
}

export default async function RolePage(props: PageProps<'/[role]'>) {
    const { role } = await props.params;
    if (!isPublicRole(role)) notFound();
    return <RoleList role={role} />;
}
