// Profiles and their sources, from src/data/profiles.json (built from data/*.csv by
// `pnpm data`). Pure: no React or Next imports.
import data from '@/data/profiles.json';

import {
    EVENT_TYPES,
    ROLES,
    STATES,
    STATUSES,
    isRole,
    isStateCode,
    type ProfileRecord,
    type Role,
    type Source,
    type StateCode,
    type TimelineEvent,
} from './profile-data';

export type Profile = ProfileRecord;
export type { Role, Source, StateCode, TimelineEvent };
export { EVENT_TYPES, ROLES, STATES, STATUSES, isRole, isStateCode };

// The JSON's strings are checked against these unions by `pnpm data`.
const stored = data as unknown as { profiles: Profile[] };

/** Every profile, newest first: the last rows of the CSVs come first. */
export function allProfiles(): Profile[] {
    return [...stored.profiles].reverse();
}

export function findProfile(id: string): Profile | undefined {
    return stored.profiles.find((p) => p.id === id);
}

/** A profile's page: /police/jane-doe. */
export const profilePath = (p: Pick<Profile, 'role' | 'id'>) =>
    `/${p.role}/${p.id}`;

/** A role's list, or one state's part of it: /police, /police/oh. */
export const listPath = (role: Role, state?: StateCode) =>
    state ? `/${role}/${state.toLowerCase()}` : `/${role}`;

/** "Menomonie, WI", "Wisconsin" or "". */
export function locationLabel(p: Pick<Profile, 'city' | 'state'>): string {
    if (p.city && p.state) return `${p.city}, ${p.state}`;
    return p.city || (p.state ? STATES[p.state] : '');
}

/** The states with at least one profile in a role, A to Z by name, with counts. */
export function statesFor(
    profiles: Profile[],
    role: Role
): { state: StateCode; count: number }[] {
    const counts = new Map<StateCode, number>();
    for (const p of profiles)
        if (p.role === role && p.state)
            counts.set(p.state, (counts.get(p.state) ?? 0) + 1);
    return [...counts]
        .map(([state, count]) => ({ state, count }))
        .sort((a, b) => STATES[a.state].localeCompare(STATES[b.state]));
}

/** Profiles featured on the home page, in this order. */
export const FEATURED_IDS = [
    'derek-chauvin',
    'nick-boney',
    'timothy-loehmann',
    'martin-folczyk',
] as const;

/** Matches every word of the query against name, title, role, department, place, keywords and details. */
export function searchProfiles(profiles: Profile[], query: string): Profile[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return profiles;
    return profiles.filter((p) => {
        const haystack = [
            p.name,
            p.title,
            ROLES[p.role].label,
            p.department,
            p.city,
            p.state,
            p.state ? STATES[p.state] : '',
            ...p.keywords,
            ...p.details.map((d) => d.value),
        ]
            .join(' ')
            .toLowerCase();
        return words.every((w) => haystack.includes(w));
    });
}

export const photoSrc = (p: Pick<Profile, 'image'>) =>
    `/profiles/${p.image || 'default.jpg'}`;

/** The YouTube id from a watch URL, or null for any other link (those show as articles). */
export function youTubeId(url: string): string | null {
    try {
        const u = new URL(url);
        const host = u.hostname.replace(/^(www|m)\./, '');
        if (host === 'youtu.be') return u.pathname.slice(1) || null;
        if (host !== 'youtube.com') return null;
        return u.searchParams.get('v');
    } catch {
        return null;
    }
}

/** The site a link points to, without "www.", for labels. */
export function siteName(url: string): string {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return url;
    }
}

/** "2020-06-01" → "Jun 1, 2020". */
export function formatDate(iso: string): string {
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
    });
}

/** 1500000 → "$1,500,000". */
export const formatMoney = (amount: number) =>
    `$${amount.toLocaleString('en-US')}`;
