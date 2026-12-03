import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ProfileView } from '@/components/profile-view';
import { RoleList } from '@/components/role-list';
import {
    ROLES,
    STATES,
    STATUSES,
    allProfiles,
    findProfile,
    isRole,
    isStateCode,
    listPath,
    photoSrc,
    profilePath,
    statesFor,
    type Role,
    type StateCode,
} from '@/lib/profiles';

// Two kinds of page share this address: a profile (/police/jane-doe) and a state's list
// (/police/oh). Ids always contain a hyphen (`pnpm data` checks), so they never clash.
// Every page is built ahead; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
    const profiles = allProfiles();
    const lists = (Object.keys(ROLES) as Role[]).flatMap((role) =>
        statesFor(profiles, role).map(({ state }) => ({
            role,
            slug: state.toLowerCase(),
        }))
    );
    return [...profiles.map((p) => ({ role: p.role, slug: p.id })), ...lists];
}

type Resolved =
    | { kind: 'profile'; profile: NonNullable<ReturnType<typeof findProfile>> }
    | { kind: 'state'; role: Role; state: StateCode }
    | null;

async function resolve(props: PageProps<'/[role]/[slug]'>): Promise<Resolved> {
    const { role, slug } = await props.params;
    if (!isRole(role)) return null;
    const state = slug.toUpperCase();
    if (slug.length === 2 && isStateCode(state))
        return { kind: 'state', role, state };
    const profile = findProfile(slug);
    return profile && profile.role === role
        ? { kind: 'profile', profile }
        : null;
}

export async function generateMetadata(
    props: PageProps<'/[role]/[slug]'>
): Promise<Metadata> {
    const page = await resolve(props);
    if (!page) return {};

    if (page.kind === 'state') {
        const label = `${ROLES[page.role].label} in ${STATES[page.state]}`;
        return {
            title: label,
            description: `${label} on Fedbook, with the news, video and records each profile is based on.`,
            alternates: { canonical: listPath(page.role, page.state) },
        };
    }

    const p = page.profile;
    // Link previews (Messages, Slack) show the title alone, so it says who, what and where.
    const title = `${p.name} · ${p.title}, ${p.department}${p.state ? `, ${p.state}` : ''}`;
    const status = p.status ? ` Status: ${STATUSES[p.status.value]}.` : '';
    const description = `${ROLES[p.role].label} profile on Fedbook.${status} Sources and records for ${p.name}.`;
    return {
        title,
        description,
        alternates: { canonical: profilePath(p) },
        openGraph: {
            type: 'profile',
            title,
            description,
            images: [photoSrc(p)],
        },
    };
}

export default async function RoleSlugPage(props: PageProps<'/[role]/[slug]'>) {
    const page = await resolve(props);
    if (!page) notFound();
    return page.kind === 'state' ? (
        <RoleList role={page.role} state={page.state} />
    ) : (
        <ProfileView profile={page.profile} />
    );
}
