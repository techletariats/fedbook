// Profiles and their sources, and helpers for them. Pure: no React or Next imports.
// Pages read profiles through src/lib/profile-store.ts (Firestore, cached). This file also holds
// the bundled copy, src/data/profiles.json (built from data/*.csv by `pnpm data`), which is the
// fallback when Firestore can't be reached and the source the import script copies to Firestore.
import data from '@/data/profiles.json';

import {
    EVENT_TYPES,
    MEDIA_TYPES,
    PHOTO_LICENSES,
    ROLES,
    STATES,
    STATUSES,
    isRole,
    isStateCode,
    youTubeId,
    type MediaItem,
    type ProfileRecord,
    type Role,
    type Source,
    type StateCode,
    type Status,
    type TimelineEvent,
} from './profile-data';

export type Profile = ProfileRecord;
export type { MediaItem, Role, Source, StateCode, Status, TimelineEvent };
export {
    EVENT_TYPES,
    MEDIA_TYPES,
    PHOTO_LICENSES,
    ROLES,
    STATES,
    STATUSES,
    isRole,
    isStateCode,
    youTubeId,
};

// The JSON's strings are checked against these unions by `pnpm data`.
const stored = data as unknown as { profiles: Profile[] };

/** The bundled profiles, in the CSVs' order (the order Firestore keeps too). */
export function bundledProfiles(): Profile[] {
    return stored.profiles;
}

/**
 * Firestore's profiles plus any the bundled file has that they don't, at the end like new CSV rows.
 * The site's copy of Firestore can be an hour old, so this is how a new profile shows on every page
 * as soon as its pull request deploys. Firestore wins for a profile that's in both.
 */
export function withNewlyBundled(
    stored: Profile[],
    bundled: Profile[]
): Profile[] {
    const ids = new Set(stored.map((p) => p.id));
    return [...stored, ...bundled.filter((p) => !ids.has(p.id))];
}

/** Newest first: the last rows of the CSVs come first. */
export function newestFirst(profiles: Profile[]): Profile[] {
    return [...profiles].reverse();
}

export function findById(profiles: Profile[], id: string): Profile | undefined {
    return profiles.find((p) => p.id === id);
}

/** A profile's page: /police/jane-doe. */
export const profilePath = (p: Pick<Profile, 'role' | 'id'>) =>
    `/${p.role}/${p.id}`;

/** The search page, everyone or one role: /find, /find/police. */
export const findPath = (role?: Role) => (role ? `/find/${role}` : '/find');

/** How many profiles each role has, in ROLES order. */
export function roleCounts(
    profiles: Profile[]
): { role: Role; count: number }[] {
    return (Object.keys(ROLES) as Role[]).map((role) => ({
        role,
        count: profiles.filter((p) => p.role === role).length,
    }));
}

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

/**
 * The profiles added most recently, for the home page (Jade, 2026-12-13). Profiles are stored role
 * by role, so this goes by the `added` date. Takes them as getProfiles() returns them, newest rows
 * first, and keeps that order for people added on the same day. Copies stored before `added` existed
 * use the bundled file's date.
 */
export function recentlyAdded(profiles: Profile[], count: number): Profile[] {
    const addedOn = (p: Profile) =>
        p.added ?? findById(bundledProfiles(), p.id)?.added ?? '';
    return [...profiles]
        .sort((a, b) => addedOn(b).localeCompare(addedOn(a)))
        .slice(0, count);
}

/** Matches every word of the query against name, title, role, department, district, place, keywords and details. */
export function searchProfiles(profiles: Profile[], query: string): Profile[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return profiles;
    return profiles.filter((p) => {
        const haystack = [
            p.name,
            p.title,
            ROLES[p.role].label,
            p.department,
            p.district,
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

type PhotoItem = Extract<MediaItem, { type: 'photo' }>;

/**
 * The licensed photo from media.csv that stands in for a headshot: the first one the profile's
 * media section shows. Undefined when there's a headshot in public/profiles/ or no photo at all.
 */
export function avatarPhoto(
    p: Pick<Profile, 'image' | 'media'>
): PhotoItem | undefined {
    if (p.image) return undefined;
    return p.media.find((m): m is PhotoItem => m.type === 'photo');
}

/** The avatar: the headshot, else the first licensed photo in media.csv, else the default. */
export function photoSrc(p: Pick<Profile, 'image' | 'media'>): string {
    if (p.image) return `/profiles/${p.image}`;
    const photo = avatarPhoto(p);
    return photo ? `/profiles/media/${photo.file}` : '/profiles/default.jpg';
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
