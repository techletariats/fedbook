import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';

import { RoleList } from '@/components/role-list';
import {
    PUBLIC_ROLES,
    ROLE_CHOICE,
    ROLES,
    isPublicRole,
    listPath,
} from '@/lib/profiles';

// /police, and any other role in PUBLIC_ROLES. While police are the only public role (ROLE_CHOICE
// off), it 308-redirects to /find (Jade, 2026-12-20: "We also don't need this page anymore").
// Anything else is a 404, including the roles that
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
    if (!ROLE_CHOICE || !isPublicRole(role)) return {};
    return {
        title: ROLES[role].label,
        description: `Every ${ROLES[role].singular} on Fedbook, with the news, video and records each profile is based on.`,
        alternates: { canonical: `/${role}` },
    };
}

export default async function RolePage(props: PageProps<'/[role]'>) {
    const { role } = await props.params;
    if (!isPublicRole(role)) notFound();
    if (!ROLE_CHOICE) permanentRedirect(listPath(role));
    return <RoleList role={role} />;
}
