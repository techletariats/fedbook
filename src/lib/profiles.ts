// Profiles and their sources, and helpers for them. Pure: no React or Next imports.
// Pages read profiles through src/lib/profile-store.ts (Firestore, cached).
import {
    EVENT_TYPES,
    MEDIA_TYPES,
    PHOTO_LICENSES,
    PUBLIC_ROLES,
    ROLE_CHOICE,
    ROLES,
    STATES,
    CASE_STATUSES,
    SEPARATIONS,
    caseStatusLabel,
    employmentLabel,
    roleAndPosition,
    standingParts,
    isPublicRole,
    isRole,
    isStateCode,
    youTubeId,
    type MediaItem,
    type ProfileRecord,
    type Role,
    type Source,
    type StateCode,
    type TimelineEvent,
} from './profile-data';
import { defaultPhotoUrl, headshotUrl, mediaPhotoUrl } from './photos';

export type Profile = ProfileRecord;
export type { MediaItem, Role, Source, StateCode, TimelineEvent };
export {
    EVENT_TYPES,
    MEDIA_TYPES,
    PHOTO_LICENSES,
    PUBLIC_ROLES,
    ROLE_CHOICE,
    ROLES,
    STATES,
    CASE_STATUSES,
    SEPARATIONS,
    caseStatusLabel,
    employmentLabel,
    roleAndPosition,
    standingParts,
    isPublicRole,
    isRole,
    isStateCode,
    youTubeId,
};

/** Only the profiles in a public role (PUBLIC_ROLES): what the public site may show. */
export function publicProfiles<T extends Pick<Profile, 'role'>>(
    profiles: T[]
): T[] {
    return profiles.filter((p) => isPublicRole(p.role));
}

/** Newest first: the profiles come oldest first (by `order`), so the last come first. */
export function newestFirst(profiles: Profile[]): Profile[] {
    return [...profiles].reverse();
}

export function findById(profiles: Profile[], id: string): Profile | undefined {
    return profiles.find((p) => p.id === id);
}

/** A profile's page: /police/jane-doe. */
export const profilePath = (p: Pick<Profile, 'role' | 'id'>) =>
    `/${p.role}/${p.id}`;

/**
 * The search page, everyone or one role: /find, /find/judges. Always /find while only one role is
 * public (ROLE_CHOICE off): /find/police redirects there.
 */
export const findPath = (role?: Role) =>
    role && ROLE_CHOICE ? `/find/${role}` : '/find';

/** How many profiles each role has, in ROLES order. */
export function roleCounts(
    profiles: Profile[]
): { role: Role; count: number }[] {
    return (Object.keys(ROLES) as Role[]).map((role) => ({
        role,
        count: profiles.filter((p) => p.role === role).length,
    }));
}

/** A role's list page, or one state's part of it: /police, /police/oh. Only while there's a role
 * to choose (ROLE_CHOICE); otherwise those pages redirect to `listPath()`. */
export const rolePagePath = (role: Role, state?: StateCode) =>
    state ? `/${role}/${state.toLowerCase()}` : `/${role}`;

/**
 * Where "everyone in this role" or "everyone in this state" lives. Police only for now (Jade,
 * 2026-12-20: "It should just go to the find page with the option selected"), so that's /find,
 * with the state in the location box: /find?location=Texas.
 */
export const listPath = (role: Role, state?: StateCode) => {
    if (ROLE_CHOICE) return rolePagePath(role, state);
    if (!state) return findPath();
    return `${findPath()}?${new URLSearchParams({ location: STATES[state] })}`;
};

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
 * The profiles added most recently, for the home page (Jade, 2026-12-13). Goes by the `added`
 * date. Takes them as getProfiles() returns them, newest first, and keeps that order for people
 * added on the same day.
 */
export function recentlyAdded(profiles: Profile[], count: number): Profile[] {
    const addedOn = (p: Profile) => p.added ?? '';
    return [...profiles]
        .sort((a, b) => addedOn(b).localeCompare(addedOn(a)))
        .slice(0, count);
}

/** Whether a profile has its own picture (a headshot or a licensed photo), not the default. */
export function hasPhoto(p: Pick<Profile, 'image' | 'media'>): boolean {
    return !!p.image || !!avatarPhoto(p);
}

/**
 * The home page's section cards (Jade, 2026-12-21: "prefer profiles with photos"): the newest
 * profiles with a photo first, then the newest without one only if there aren't enough.
 */
export function featuredProfiles(
    profiles: Profile[],
    count: number
): Profile[] {
    const newest = recentlyAdded(profiles, profiles.length);
    return [
        ...newest.filter(hasPhoto),
        ...newest.filter((p) => !hasPhoto(p)),
    ].slice(0, count);
}

/** Matches every word of the query against name, role, position, employment, case status, department, district, place, keywords and details. */
export function searchProfiles(profiles: Profile[], query: string): Profile[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return profiles;
    return profiles.filter((p) => {
        const haystack = [
            p.name,
            ...standingParts(p),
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
 * The licensed photo in a profile's media that stands in for a headshot: the first one the profile's
 * media section shows. Undefined when there's a headshot or no photo at all.
 */
export function avatarPhoto(
    p: Pick<Profile, 'image' | 'media'>
): PhotoItem | undefined {
    if (p.image) return undefined;
    return p.media.find((m): m is PhotoItem => m.type === 'photo');
}

/**
 * The avatar's address in Cloud Storage (src/lib/photos.ts): the headshot, else the first licensed
 * photo in its media, else the default.
 */
export function photoSrc(p: Pick<Profile, 'image' | 'media'>): string {
    if (p.image) return headshotUrl(p.image);
    const photo = avatarPhoto(p);
    return photo ? mediaPhotoUrl(photo.file) : defaultPhotoUrl();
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
