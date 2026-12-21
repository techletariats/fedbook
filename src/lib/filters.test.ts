import { describe, expect, it } from 'vitest';

import {
    activeFilterCount,
    findHref,
    chosenFilters,
    EMPTY_FILTERS,
    filterOptions,
    filterProfiles,
    filtersToQuery,
    parseFilters,
    resetFilters,
    resultsSummary,
    withoutFilter,
    type Filters,
} from './filters';
import type { Profile } from './profiles';

const base: Profile = {
    id: 'jane-roe',
    role: 'police',
    name: 'Jane Roe',
    position: 'Officer',
    employment: { employed: 'unknown' },
    department: 'Springfield Police Department',
    departmentUrl: '',
    state: 'IL',
    city: 'Springfield',
    district: '',
    districtUrl: '',
    keywords: ['Shooting'],
    details: [],
    image: '',
    events: [],
    sources: [],
    media: [],
};

const profiles: Profile[] = [
    {
        ...base,
        employment: {
            employed: 'no',
            separation: 'fired',
            date: '2020-01-01',
            url: 'https://a.org',
        },
    },
    {
        ...base,
        id: 'john-doe',
        name: 'John Doe',
        keywords: ['Restraint', 'shooting'],
        state: 'MN',
        caseStatus: {
            value: 'convicted',
            date: '2021-01-01',
            url: 'https://a.org',
        },
    },
    {
        ...base,
        id: 'ann-lee',
        name: 'Ann Lee',
        role: 'judges',
        position: 'Judge',
        state: 'MN',
        keywords: ['Bail'],
    },
    { ...base, id: 'no-state', name: 'No State', state: '', keywords: [] },
];

const f = (over: Partial<Filters>): Filters => ({ ...EMPTY_FILTERS, ...over });
const ids = (list: Profile[]) => list.map((p) => p.id);

describe('parseFilters', () => {
    it('reads single and repeated values', () => {
        expect(
            parseFilters({
                q: ' floyd ',
                role: ['police', 'judges'],
                location: ' Nashville, TN ',
                status: 'fired',
                topic: ['Shooting'],
            })
        ).toEqual({
            q: 'floyd',
            // Police only for now (PUBLIC_ROLES): there's no role to choose, so ?role= is dropped.
            roles: [],
            location: 'Nashville, TN',
            statuses: ['fired'],
        });
    });

    it('drops values it does not know, without failing', () => {
        expect(
            parseFilters({
                role: ['sheriffs', 'police', 'police'],
                state: ['zz', 'Ohio', 'oh'],
                status: 'gone',
                topic: ['Shooting'],
            })
        ).toEqual(EMPTY_FILTERS);
    });

    it('drops roles that are not public, so an old ?role=judges link shows everyone', () => {
        expect(parseFilters({ role: ['judges', 'politicians'] })).toEqual(
            EMPTY_FILTERS
        );
    });

    it('reads an empty query as no filters', () => {
        expect(parseFilters({})).toEqual(EMPTY_FILTERS);
    });

    it('caps how long a location can be', () => {
        expect(
            parseFilters({ location: 'x'.repeat(500) }).location
        ).toHaveLength(100);
    });
});

describe('filtersToQuery and findHref', () => {
    it('round-trips through parseFilters', () => {
        const filters = f({
            q: 'police brutality',
            location: 'Nashville, TN',
            statuses: ['convicted'],
        });
        const query = filtersToQuery(filters);
        expect(query).toBe(
            'q=police+brutality&location=Nashville%2C+TN&status=convicted'
        );
        const params: Record<string, string[]> = {};
        for (const [k, v] of new URLSearchParams(query))
            params[k] = [...(params[k] ?? []), v];
        expect(parseFilters(params)).toEqual(filters);
    });

    it('links to plain /find with nothing chosen', () => {
        expect(findHref(EMPTY_FILTERS)).toBe('/find');
        expect(findHref(f({ roles: ['judges'] }))).toBe('/find?role=judges');
    });

    it('links a role to plain /find while police are the only public role', () => {
        expect(findHref(EMPTY_FILTERS, 'police')).toBe('/find');
        expect(
            findHref(
                f({ q: 'floyd', roles: ['police'], location: 'mn' }),
                'police'
            )
        ).toBe('/find?q=floyd&location=mn');
    });
});

describe('filterProfiles', () => {
    it.each<[Partial<Filters>, string[]]>([
        [{}, ['jane-roe', 'john-doe', 'ann-lee', 'no-state']],
        [{ roles: ['judges'] }, ['ann-lee']],
        [
            { roles: ['police', 'judges'] },
            ['jane-roe', 'john-doe', 'ann-lee', 'no-state'],
        ],
        [{ location: 'Minneapolis, MN' }, ['john-doe', 'ann-lee']],
        [{ location: 'minnesota', roles: ['police'] }, ['john-doe']],
        [
            { location: 'Nowhere' },
            ['jane-roe', 'john-doe', 'ann-lee', 'no-state'],
        ],
        [{ statuses: ['fired', 'convicted'] }, ['jane-roe', 'john-doe']],
        [{ q: 'doe', location: 'MN' }, ['john-doe']],
        [{ q: 'doe', roles: ['judges'] }, []],
    ])('%o', (over, expected) => {
        expect(ids(filterProfiles(profiles, f(over)))).toEqual(expected);
    });
});

describe('filterOptions', () => {
    it('counts every option with nothing chosen', () => {
        const o = filterOptions(profiles, EMPTY_FILTERS);
        // No role filter while police are the only public role (PUBLIC_ROLES).
        expect(o.roles).toEqual([]);
        expect(o.statuses.map((s) => [s.value, s.count])).toEqual([
            ['fired', 1],
            ['convicted', 1],
        ]);
    });

    it('counts a group without its own choices, but with the others', () => {
        const o = filterOptions(
            profiles,
            f({ roles: ['police'], location: 'MN' })
        );
        expect(o.roles).toEqual([]);
    });
});

describe('helpers', () => {
    const filters = f({
        q: 'doe',
        roles: ['police'],
        location: 'Nashville, TN',
    });

    it('counts, removes and resets filters', () => {
        expect(activeFilterCount(filters)).toBe(2);
        expect(withoutFilter(filters, 'location', 'x').location).toBe('');
        expect(resetFilters(filters)).toEqual(f({ q: 'doe' }));
    });

    it('labels the chosen filters', () => {
        expect(chosenFilters(filters)).toEqual([
            { group: 'roles', value: 'police', label: 'Police' },
            {
                group: 'location',
                value: 'Nashville, TN',
                label: 'Tennessee',
            },
        ]);
    });

    it.each<[number, Partial<Filters>, string]>([
        [4, {}, '4 profiles'],
        [1, { q: 'doe' }, '1 of 4 profiles matches “doe”'],
        [2, { roles: ['police'] }, '2 of 4 profiles match your filters'],
        [
            0,
            { q: 'x', roles: ['police'] },
            '0 of 4 profiles match “x” and your filters',
        ],
    ])('summarizes %i results for %o', (count, over, text) => {
        expect(resultsSummary(count, 4, f(over))).toBe(text);
    });
});

describe('the status filter, from employment and case status', () => {
    it('matches either, and keeps old links working', () => {
        expect(
            parseFilters({
                status: ['active', 'left-office', 'suspended', 'fired'],
            }).statuses
        ).toEqual(['employed', 'left', 'fired']);
        expect(
            ids(filterProfiles(profiles, f({ statuses: ['convicted'] })))
        ).toEqual(['john-doe']);
        expect(
            ids(filterProfiles(profiles, f({ statuses: ['fired'] })))
        ).toEqual(['jane-roe']);
    });
});
