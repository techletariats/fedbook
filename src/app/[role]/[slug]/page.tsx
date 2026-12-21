import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';

import { ProfileView } from '@/components/profile-view';
import { RoleList } from '@/components/role-list';
import {
    PUBLIC_ROLES,
    ROLE_CHOICE,
    ROLES,
    STATES,
    caseStatusLabel,
    employmentLabel,
    roleAndPosition,
    isPublicRole,
    isStateCode,
    listPath,
    photoSrc,
    rolePagePath,
    profilePath,
    statesFor,
    type Profile,
    type Role,
    type StateCode,
} from '@/lib/profiles';
import { getProfile, getProfiles } from '@/lib/profile-store';

// Two kinds of page share this address: a profile (/police/jane-doe) and a state's list
// (/police/oh). Ids always contain a hyphen (validateProfile checks), so they never clash.
// Every page is built ahead from the profiles at build time. A profile added to Firestore after
// the build is rendered on its first visit; anything else is a 404. Pages refresh hourly with the
// cached profiles (src/lib/profile-store.ts).
export const dynamicParams = true;
export const revalidate = 3600;

export async function generateStaticParams() {
    const profiles = await getProfiles();
    // State lists are built only while there's a role to choose; otherwise they redirect.
    const lists = (ROLE_CHOICE ? PUBLIC_ROLES : []).flatMap((role) =>
        statesFor(profiles, role).map(({ state }) => ({
            role,
            slug: state.toLowerCase(),
        }))
    );
    return [...profiles.map((p) => ({ role: p.role, slug: p.id })), ...lists];
}

type Resolved =
    | { kind: 'profile'; profile: Profile }
    | { kind: 'state'; role: Role; state: StateCode }
    | null;

async function resolve(props: PageProps<'/[role]/[slug]'>): Promise<Resolved> {
    const { role, slug } = await props.params;
    // Roles that aren't public (PUBLIC_ROLES) are a 404, profiles and state lists alike.
    if (!isPublicRole(role)) return null;
    const state = slug.toUpperCase();
    if (slug.length === 2 && isStateCode(state)) {
        // Only states with profiles in this role have a list, as before.
        const listed = statesFor(await getProfiles(), role).some(
            (s) => s.state === state
        );
        return listed ? { kind: 'state', role, state } : null;
    }
    const profile = await getProfile(slug);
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
        if (!ROLE_CHOICE) return {};
        const label = `${ROLES[page.role].label} in ${STATES[page.state]}`;
        return {
            title: label,
            description: `${label} on Fedbook, with the news, video and records each profile is based on.`,
            alternates: { canonical: rolePagePath(page.role, page.state) },
        };
    }

    const p = page.profile;
    // Link previews (Messages, Slack) show the title alone, so it says who, what and where.
    const title = `${p.name} · ${roleAndPosition(p).join(' · ')}, ${p.department}${p.state ? `, ${p.state}` : ''}`;
    const standing = [employmentLabel(p), caseStatusLabel(p)].filter(Boolean);
    const status = standing.length ? ` ${standing.join('. ')}.` : '';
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
    // Police only for now: a state's list is /find with the state selected (Jade, 2026-12-20).
    if (page.kind === 'state' && !ROLE_CHOICE)
        permanentRedirect(listPath(page.role, page.state));
    return page.kind === 'state' ? (
        <RoleList role={page.role} state={page.state} />
    ) : (
        <ProfileView profile={page.profile} />
    );
}
