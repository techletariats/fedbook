// Filters for the home page and /find: role, location (a state, from "City, ST") and status, on
// top of the search (?q=). All of it lives in the URL query (?location=Nashville%2C+TN), so a filtered
// list can be shared and works with back and forward. Pure: no React or Next imports.
import {
    CASE_STATUSES,
    PUBLIC_ROLES,
    ROLE_CHOICE,
    ROLES,
    SEPARATIONS,
    STATES,
    isPublicRole,
    searchProfiles,
    type Profile,
    type Role,
    type StateCode,
} from './profiles';
import { parseLocation } from './location';

/**
 * The status filter (?status=): where someone stands, from employment and the case status (the
 * old single `status` was split in two on 2026-12-20). A profile can match several: fired and
 * convicted. Employment first, then the case, in CASE_STATUSES order.
 */
export const STANDINGS = {
    employed: 'Still employed',
    fired: SEPARATIONS.fired,
    resigned: SEPARATIONS.resigned,
    retired: SEPARATIONS.retired,
    discharged: SEPARATIONS.discharged,
    decertified: SEPARATIONS.decertified,
    left: 'Left the job',
    ...Object.fromEntries(
        Object.entries(CASE_STATUSES).filter(([k]) => k !== 'none')
    ),
} as Record<string, string>;

export type Status = string;

/** Old ?status= values that still work in shared links. */
const OLD_STATUS: Record<string, string> = {
    active: 'employed',
    'left-office': 'left',
};

/** The standings a profile has, for the status filter. */
export function standingsOf(p: Profile): string[] {
    const out: string[] = [];
    const e = p.employment;
    if (e?.employed === 'yes') out.push('employed');
    if (e?.employed === 'no')
        out.push(
            e.separation && e.separation !== 'other' ? e.separation : 'left'
        );
    if (p.caseStatus && p.caseStatus.value !== 'none')
        out.push(p.caseStatus.value);
    return out;
}

export interface Filters {
    /** The search words, trimmed. */
    q: string;
    roles: Role[];
    /** What was typed in "City and state", trimmed. Only its state filters, for now. */
    location: string;
    statuses: Status[];
}

export type FilterGroup = 'roles' | 'location' | 'statuses';

/** The state in the location text, if it names one. */
export const locationState = (filters: Filters): StateCode | null =>
    parseLocation(filters.location);

/** Each group's name in the URL. Repeat it for more than one value: ?role=police&role=judges. */
export const FILTER_PARAMS: Record<FilterGroup, string> = {
    roles: 'role',
    location: 'location',
    statuses: 'status',
};

export const FILTER_GROUPS = Object.keys(FILTER_PARAMS) as FilterGroup[];

export const EMPTY_FILTERS: Filters = {
    q: '',
    roles: [],
    location: '',
    statuses: [],
};

type SearchParams = Record<string, string | string[] | undefined>;

const values = (params: SearchParams, key: string): string[] => {
    const v = params[key];
    return (Array.isArray(v) ? v : v === undefined ? [] : [v])
        .map((s) => s.trim())
        .filter(Boolean);
};

/** Unique values, keeping the first spelling of each (compared without case). */
function unique(list: string[]): string[] {
    const seen = new Set<string>();
    return list.filter((s) => {
        const k = s.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
}

const isStatus = (value: string): value is Status =>
    Object.hasOwn(STANDINGS, value);

/** Reads the filters from a page's searchParams. Unknown values are dropped, never an error. */
export function parseFilters(params: SearchParams): Filters {
    const q = values(params, 'q')[0] ?? '';
    return {
        q,
        // Only public roles (PUBLIC_ROLES), and none while there's no role to choose (ROLE_CHOICE
        // off): ?role=police or ?role=judges in an old link is dropped, never an empty list.
        roles: ROLE_CHOICE
            ? unique(values(params, FILTER_PARAMS.roles)).filter(isPublicRole)
            : [],
        // Long text can't be a real place; cap it. Old ?state= and ?topic= links are ignored.
        location: (values(params, FILTER_PARAMS.location)[0] ?? '').slice(
            0,
            100
        ),
        statuses: unique(
            values(params, FILTER_PARAMS.statuses).map(
                (s) => OLD_STATUS[s] ?? s
            )
        ).filter(isStatus),
    };
}

/** The query string for some filters, without the "?": empty groups are left out. */
export function filtersToQuery(filters: Filters): string {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.location) params.set(FILTER_PARAMS.location, filters.location);
    for (const group of ['roles', 'statuses'] as const)
        for (const value of filters[group])
            params.append(FILTER_PARAMS[group], value);
    return params.toString();
}

/**
 * /find with these filters. Given a role while roles can be chosen (ROLE_CHOICE), the link is
 * that role's page (/find/judges), and the role is the path, not a filter in the query.
 */
export function findHref(filters: Filters, role?: Role): string {
    const query = filtersToQuery(role ? { ...filters, roles: [] } : filters);
    const path = role && ROLE_CHOICE ? `/find/${role}` : '/find';
    return query ? `${path}?${query}` : path;
}

/** How many filters are chosen, not counting the search. */
export const activeFilterCount = (filters: Filters) =>
    filters.roles.length +
    filters.statuses.length +
    (locationState(filters) ? 1 : 0);

/** The same filters with one value taken out, for "remove this filter" links. */
export function withoutFilter(
    filters: Filters,
    group: FilterGroup,
    value: string
): Filters {
    if (group === 'location') return { ...filters, location: '' };
    return {
        ...filters,
        [group]: filters[group].filter((v) => v !== value),
    };
}

/** Keeps the search, drops every filter. */
export const resetFilters = (filters: Filters): Filters => ({
    ...EMPTY_FILTERS,
    q: filters.q,
});

/** Whether a profile passes one group. An empty group lets everyone through. */
function matchesGroup(p: Profile, group: FilterGroup, f: Filters): boolean {
    switch (group) {
        case 'roles':
            return f.roles.length === 0 || f.roles.includes(p.role);
        case 'location': {
            const state = locationState(f);
            return !state || p.state === state;
        }
        case 'statuses':
            return (
                f.statuses.length === 0 ||
                standingsOf(p).some((s) => f.statuses.includes(s))
            );
    }
}

/**
 * The profiles that match the search and every group. Within a group any value matches (police
 * or judges); across groups all must match (police in Minnesota).
 */
export function filterProfiles(
    profiles: Profile[],
    filters: Filters,
    skip?: FilterGroup
): Profile[] {
    return searchProfiles(profiles, filters.q).filter((p) =>
        FILTER_GROUPS.every((g) => g === skip || matchesGroup(p, g, filters))
    );
}

export interface FilterOption {
    /** The value in the URL. */
    value: string;
    label: string;
    /** Profiles this option would show, given the search and the other groups. */
    count: number;
    checked: boolean;
}

export type FilterOptions = Record<'roles' | 'statuses', FilterOption[]>;

/**
 * Every option of every group, with counts. A group's counts apply the search and the other
 * groups but not itself, so ticking a second role adds to the list instead of emptying it.
 * The public roles (PUBLIC_ROLES) are all listed when there's a choice (ROLE_CHOICE), and the
 * group is empty, so the panel leaves it out, while police are the only role; statuses only when a
 * profile has them (or when they're chosen).
 */
export function filterOptions(
    profiles: Profile[],
    filters: Filters
): FilterOptions {
    const countBy = (group: FilterGroup, keys: (p: Profile) => string[]) => {
        const counts = new Map<string, number>();
        for (const p of filterProfiles(profiles, filters, group))
            for (const k of new Set(keys(p)))
                counts.set(k, (counts.get(k) ?? 0) + 1);
        return counts;
    };

    const roleCounts = countBy('roles', (p) => [p.role]);
    const roles = (ROLE_CHOICE ? PUBLIC_ROLES : []).map((r) => ({
        value: r,
        label: ROLES[r].label,
        count: roleCounts.get(r) ?? 0,
        checked: filters.roles.includes(r),
    }));

    const statusCounts = countBy('statuses', standingsOf);
    const statusesInData = new Set<Status>([
        ...profiles.flatMap(standingsOf),
        ...filters.statuses,
    ]);
    const statuses = Object.keys(STANDINGS)
        .filter((s) => statusesInData.has(s))
        .map((s) => ({
            value: s,
            label: STANDINGS[s],
            count: statusCounts.get(s) ?? 0,
            checked: filters.statuses.includes(s),
        }));

    return { roles, statuses };
}

/** Labels of the chosen filters, for the summary and the "remove" links. */
export function chosenFilters(
    filters: Filters
): { group: FilterGroup; value: string; label: string }[] {
    const out: { group: FilterGroup; value: string; label: string }[] = [
        ...filters.roles.map((v) => ({
            group: 'roles' as const,
            value: v,
            label: ROLES[v].label,
        })),
    ];
    const state = locationState(filters);
    if (state)
        out.push({
            group: 'location',
            value: filters.location,
            label: STATES[state],
        });
    for (const v of filters.statuses)
        out.push({ group: 'statuses', value: v, label: STANDINGS[v] });
    return out;
}

/** "3 profiles", "1 of 49 profiles match “chauvin”", read out when the results change. */
export function resultsSummary(
    count: number,
    total: number,
    filters: Filters
): string {
    const noun = (n: number) => (n === 1 ? 'profile' : 'profiles');
    const narrowed = !!filters.q || activeFilterCount(filters) > 0;
    if (!narrowed) return `${count} ${noun(count)}`;
    const verb = count === 1 ? 'matches' : 'match';
    const what = filters.q
        ? `“${filters.q}”${activeFilterCount(filters) > 0 ? ' and your filters' : ''}`
        : 'your filters';
    return `${count} of ${total} ${noun(total)} ${verb} ${what}`;
}
