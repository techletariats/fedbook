// Filters for the home page and /find: role, location (a state, from "City, ST"), status, harm
// level (?harm=10-60, the public Record score), commended (?commended=1) and tag (?tag=handcuffed, an
// exact keyword, Jade 2026-12-21), on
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
import {
    MAX_SCORE,
    SCORE_SHORT_LABEL,
    SHOW_RECORD_SCORE_PUBLICLY,
    hasCommendation,
    recordScore,
} from './record-score';

/** The harm level filter moves in steps of 5 (Jade, 2026-12-20). */
export const HARM_STEP = 5;

/** A harm level range, both ends included: [min, max], 0-100 in steps of HARM_STEP. */
export type HarmRange = readonly [number, number];

/** The whole scale: no harm filter. */
export const FULL_HARM: HarmRange = [0, MAX_SCORE];

export const isFullHarm = (r: HarmRange) =>
    r[0] === FULL_HARM[0] && r[1] === FULL_HARM[1];

/** A number from the URL, snapped to the nearest step and kept on the scale; NaN when it isn't one. */
function harmValue(text: string): number {
    if (!/^\d{1,3}$/.test(text.trim())) return NaN;
    const n = Math.round(Number(text) / HARM_STEP) * HARM_STEP;
    return Math.min(MAX_SCORE, Math.max(0, n));
}

/**
 * Reads ?harm=MIN-MAX ("10-60"). Without JavaScript the form sends the two sliders as
 * ?harmMin=10&harmMax=60 instead, so those are read too. Values snap to steps of 5 and stay in
 * 0-100; ends given the wrong way round are swapped; anything else is the full scale.
 */
export function parseHarm(
    harm?: string,
    min?: string,
    max?: string
): HarmRange {
    let lo: number;
    let hi: number;
    const range = harm?.trim().match(/^(\d{1,3})-(\d{1,3})$/);
    if (range) {
        lo = harmValue(range[1]);
        hi = harmValue(range[2]);
    } else if (min !== undefined || max !== undefined) {
        lo = min === undefined || min.trim() === '' ? 0 : harmValue(min);
        hi =
            max === undefined || max.trim() === '' ? MAX_SCORE : harmValue(max);
    } else return FULL_HARM;
    if (Number.isNaN(lo) || Number.isNaN(hi)) return FULL_HARM;
    return lo <= hi ? [lo, hi] : [hi, lo];
}

/** "10-60" for the URL. */
export const harmToParam = (r: HarmRange) => `${r[0]}-${r[1]}`;

/** "Harm level 10–60" (or "Harm level 30" when both ends meet), for the panel and the chips. */
export const harmLabel = (r: HarmRange) =>
    `${SCORE_SHORT_LABEL} ${r[0] === r[1] ? r[0] : `${r[0]}–${r[1]}`}`;

/** Each profile's public score, worked out once per profile object. */
const scores = new WeakMap<object, number>();
export function publicScore(p: Profile): number {
    let s = scores.get(p);
    if (s === undefined) {
        s = recordScore(p).score;
        scores.set(p, s);
    }
    return s;
}

/** Whether a profile's public score (recordScore) is in the range. */
export const inHarmRange = (p: Profile, r: HarmRange) =>
    isFullHarm(r) || (publicScore(p) >= r[0] && publicScore(p) <= r[1]);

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
    /** What was typed in "City or state", trimmed. Only its state filters, for now. */
    location: string;
    statuses: Status[];
    /**
     * The harm level range (?harm=10-60), FULL_HARM when not filtered. Only while the score is
     * public (SHOW_RECORD_SCORE_PUBLICLY); otherwise always FULL_HARM.
     */
    harm: HarmRange;
    /** Only profiles with a commendation event (?commended=1). */
    commended: boolean;
    /**
     * Keywords (?tag=), from the tag pills on a profile (Jade, 2026-12-21). Each must equal one of
     * a profile's keywords, ignoring case and outer spaces; any of them matches.
     */
    tags: string[];
}

export type FilterGroup =
    'roles' | 'location' | 'statuses' | 'harm' | 'commended' | 'tags';

/** The state in the location text, if it names one. */
export const locationState = (filters: Filters): StateCode | null =>
    parseLocation(filters.location);

/** Each group's name in the URL. Repeat it for more than one value: ?role=police&role=judges. */
export const FILTER_PARAMS: Record<FilterGroup, string> = {
    roles: 'role',
    location: 'location',
    statuses: 'status',
    harm: 'harm',
    commended: 'commended',
    tags: 'tag',
};

/** The commended filter's value in the URL: ?commended=1. */
export const COMMENDED_VALUE = '1';

/** The label for the commended filter, its checkbox and its chip. */
export const COMMENDED_FILTER_LABEL = 'Commended only';

/** The two sliders' names, sent only without JavaScript (with it, one ?harm=MIN-MAX is sent). */
export const HARM_PARAMS = { min: 'harmMin', max: 'harmMax' } as const;

export const FILTER_GROUPS = Object.keys(FILTER_PARAMS) as FilterGroup[];

export const EMPTY_FILTERS: Filters = {
    q: '',
    roles: [],
    location: '',
    statuses: [],
    harm: FULL_HARM,
    commended: false,
    tags: [],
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
        harm: SHOW_RECORD_SCORE_PUBLICLY
            ? parseHarm(
                  values(params, FILTER_PARAMS.harm)[0],
                  values(params, HARM_PARAMS.min)[0],
                  values(params, HARM_PARAMS.max)[0]
              )
            : FULL_HARM,
        // Any of 1, true, on (a checkbox without a value sends "on").
        commended: ['1', 'true', 'on'].includes(
            (values(params, FILTER_PARAMS.commended)[0] ?? '').toLowerCase()
        ),
        // A keyword is short; a long value can't be one. A few at most.
        tags: unique(values(params, FILTER_PARAMS.tags))
            .filter((t) => t.length <= 100)
            .slice(0, 10),
    };
}

/** The query string for some filters, without the "?": empty groups are left out. */
export function filtersToQuery(filters: Filters): string {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.location) params.set(FILTER_PARAMS.location, filters.location);
    for (const group of ['roles', 'statuses', 'tags'] as const)
        for (const value of filters[group])
            params.append(FILTER_PARAMS[group], value);
    if (!isFullHarm(filters.harm))
        params.set(FILTER_PARAMS.harm, harmToParam(filters.harm));
    if (filters.commended) params.set(FILTER_PARAMS.commended, COMMENDED_VALUE);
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
    (locationState(filters) ? 1 : 0) +
    (isFullHarm(filters.harm) ? 0 : 1) +
    (filters.commended ? 1 : 0) +
    filters.tags.length;

/** The same filters with one value taken out, for "remove this filter" links. */
export function withoutFilter(
    filters: Filters,
    group: FilterGroup,
    value: string
): Filters {
    if (group === 'location') return { ...filters, location: '' };
    if (group === 'harm') return { ...filters, harm: FULL_HARM };
    if (group === 'commended') return { ...filters, commended: false };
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

const tagKey = (t: string) => t.trim().toLowerCase();

/** Whether one of a profile's keywords is one of the tags (ignoring case and outer spaces). */
export function hasTag(p: Profile, tags: string[]): boolean {
    const wanted = new Set(tags.map(tagKey));
    return p.keywords.some((k) => wanted.has(tagKey(k)));
}

/**
 * A keyword for display: its first letter capitalized, the rest as stored, so "pregnant woman"
 * reads "Pregnant woman" and "MADD Hero" stays (Jade, 2026-12-21). The stored keyword is unchanged.
 */
export function tagLabel(tag: string): string {
    const t = tag.trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
}

/** /find with only this tag: where a tag pill on a profile links. */
export const tagHref = (tag: string) =>
    findHref({ ...EMPTY_FILTERS, tags: [tag.trim()] });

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
        case 'harm':
            return inHarmRange(p, f.harm);
        case 'commended':
            return !f.commended || hasCommendation(p);
        case 'tags':
            return f.tags.length === 0 || hasTag(p, f.tags);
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

/**
 * `commended` is one option ("Commended only") when a profile has a commendation or the filter is
 * on, and empty otherwise, so the panel leaves it out.
 */
export type FilterOptions = Record<
    'roles' | 'statuses' | 'commended',
    FilterOption[]
>;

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

    const commendedCount = filterProfiles(
        profiles,
        filters,
        'commended'
    ).filter(hasCommendation).length;
    const commended =
        filters.commended || profiles.some(hasCommendation)
            ? [
                  {
                      value: COMMENDED_VALUE,
                      label: COMMENDED_FILTER_LABEL,
                      count: commendedCount,
                      checked: filters.commended,
                  },
              ]
            : [];

    return { roles, statuses, commended };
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
    if (!isFullHarm(filters.harm))
        out.push({
            group: 'harm',
            value: harmToParam(filters.harm),
            label: harmLabel(filters.harm),
        });
    if (filters.commended)
        out.push({
            group: 'commended',
            value: COMMENDED_VALUE,
            label: 'Commended',
        });
    for (const v of filters.tags)
        out.push({ group: 'tags', value: v, label: `Tag: ${tagLabel(v)}` });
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

/** "Above 50" on the home page (Jade, 2026-12-20): the range its section and link use. */
export const HIGH_HARM: HarmRange = [50, MAX_SCORE];

/**
 * The home page's two sections (Jade, 2026-12-21: commended first, then high harm): commended
 * profiles and ones with high harm (HIGH_HARM), each as the /find filters behind its "Browse all" link, so the section, its count and the
 * link always agree.
 */
export const HIGH_HARM_FILTERS: Filters = { ...EMPTY_FILTERS, harm: HIGH_HARM };
/**
 * Commended with no documented harm (Jade, 2026-12-21: "Officers shouldn't show here if they have a
 * harm record"). /find?commended=1 on its own still lists every commended profile.
 */
export const COMMENDED_FILTERS: Filters = {
    ...EMPTY_FILTERS,
    commended: true,
    harm: SHOW_RECORD_SCORE_PUBLICLY ? [0, 0] : FULL_HARM,
};
