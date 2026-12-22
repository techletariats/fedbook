import { describe, expect, it } from 'vitest';

import {
    activeFilterCount,
    findHref,
    chosenFilters,
    EMPTY_FILTERS,
    filterOptions,
    filterProfiles,
    filtersToQuery,
    COMMENDED_FILTERS,
    HIGH_HARM_FILTERS,
    harmLabel,
    parseHarm,
    publicScore,
    parseFilters,
    resetFilters,
    resultsSummary,
    tagHref,
    tagLabel,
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
            harm: [0, 100],
            commended: false,
            tags: [],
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

describe('harm level filter', () => {
    const incident = (harm: 'death' | 'injury' | 'threat') => ({
        date: '2020-01-01',
        type: 'incident' as const,
        description: 'x',
        url: `https://a.org/${harm}`,
        harm,
    });
    // Scores 0, 15, 30 and 60.
    const scored: Profile[] = [
        { ...base, id: 'zero-score' },
        { ...base, id: 'threat-score', events: [incident('threat')] },
        { ...base, id: 'injury-score', events: [incident('injury')] },
        { ...base, id: 'death-score', events: [incident('death')] },
    ];

    it('uses the public score', () => {
        expect(scored.map(publicScore)).toEqual([0, 15, 30, 60]);
    });

    it('parses ?harm=MIN-MAX, snapping to steps of 5 and keeping 0-100', () => {
        expect(parseHarm('10-60')).toEqual([10, 60]);
        expect(parseHarm('12-58')).toEqual([10, 60]);
        expect(parseHarm('60-10')).toEqual([10, 60]);
        expect(parseHarm('0-500')).toEqual([0, 100]);
        expect(parseHarm('30-30')).toEqual([30, 30]);
        for (const bad of ['', 'x', '10', '-5-10', '10-', 'a-b', '1.5-20'])
            expect(parseHarm(bad)).toEqual([0, 100]);
    });

    it('reads the no-JavaScript slider fields, harmMin and harmMax', () => {
        expect(parseHarm(undefined, '20', '75')).toEqual([20, 75]);
        expect(parseHarm(undefined, '20', undefined)).toEqual([20, 100]);
        expect(parseHarm(undefined, '0', '100')).toEqual([0, 100]);
        expect(parseHarm(undefined, 'x', '50')).toEqual([0, 100]);
        // ?harm= wins when both are there.
        expect(parseHarm('40-50', '0', '100')).toEqual([40, 50]);
        expect(parseFilters({ harmMin: '30', harmMax: '60' }).harm).toEqual([
            30, 60,
        ]);
    });

    it('round-trips through the URL, and leaves out the full scale', () => {
        expect(filtersToQuery(f({ harm: [0, 100] }))).toBe('');
        const filters = f({ harm: [30, 100], statuses: ['fired'] });
        const query = filtersToQuery(filters);
        expect(query).toBe('status=fired&harm=30-100');
        expect(
            parseFilters(Object.fromEntries(new URLSearchParams(query)))
        ).toEqual(filters);
        expect(findHref(f({ harm: [10, 60] }))).toBe('/find?harm=10-60');
    });

    it('matches scores inside the range, ends included', () => {
        expect(ids(filterProfiles(scored, f({ harm: [15, 30] })))).toEqual([
            'threat-score',
            'injury-score',
        ]);
        expect(ids(filterProfiles(scored, f({ harm: [0, 0] })))).toEqual([
            'zero-score',
        ]);
        expect(ids(filterProfiles(scored, f({ harm: [35, 100] })))).toEqual([
            'death-score',
        ]);
        expect(filterProfiles(scored, f({}))).toHaveLength(4);
    });

    it('counts as one filter, with a label and a remove link', () => {
        const filters = f({ harm: [10, 60] });
        expect(activeFilterCount(filters)).toBe(1);
        expect(activeFilterCount(f({}))).toBe(0);
        expect(chosenFilters(filters)).toEqual([
            { group: 'harm', value: '10-60', label: 'Harm level 10–60' },
        ]);
        expect(withoutFilter(filters, 'harm', '10-60').harm).toEqual([0, 100]);
        expect(resetFilters(filters).harm).toEqual([0, 100]);
        expect(harmLabel([30, 30])).toBe('Harm level 30');
        expect(resultsSummary(1, 4, filters)).toBe(
            '1 of 4 profiles matches your filters'
        );
    });

    it('applies to the other groups’ counts', () => {
        const options = filterOptions(scored, f({ harm: [60, 100] }));
        expect(options.statuses).toEqual([]);
        expect(options.commended).toEqual([]);
        const withFired = scored.map((p) => ({
            ...p,
            employment: {
                employed: 'no' as const,
                separation: 'fired' as const,
                url: 'https://a.org',
            },
        }));
        expect(
            filterOptions(withFired, f({ harm: [60, 100] })).statuses[0].count
        ).toBe(1);
    });
});

describe('commended filter', () => {
    const commendation = {
        date: '2019-05-01',
        type: 'commendation' as const,
        description: 'Received a lifesaving award.',
        url: 'https://a.org/award',
    };
    const death = {
        date: '2020-01-01',
        type: 'incident' as const,
        description: 'x',
        url: 'https://a.org/death',
        harm: 'death' as const,
    };
    const people: Profile[] = [
        { ...base, id: 'plain-one' },
        { ...base, id: 'commended-one', events: [commendation] },
        { ...base, id: 'commended-harm', events: [death, commendation] },
        { ...base, id: 'harm-only', events: [death] },
    ];

    it('reads ?commended=1 (and a checkbox’s "on"), and nothing else', () => {
        expect(parseFilters({ commended: '1' }).commended).toBe(true);
        expect(parseFilters({ commended: 'on' }).commended).toBe(true);
        expect(parseFilters({ commended: '0' }).commended).toBe(false);
        expect(parseFilters({ commended: 'yes please' }).commended).toBe(false);
        expect(parseFilters({}).commended).toBe(false);
    });

    it('round-trips through the URL', () => {
        const filters = f({ commended: true, harm: [0, 0] });
        expect(filtersToQuery(filters)).toBe('harm=0-0&commended=1');
        expect(
            parseFilters(
                Object.fromEntries(new URLSearchParams(filtersToQuery(filters)))
            )
        ).toEqual(filters);
        expect(findHref(COMMENDED_FILTERS)).toBe('/find?harm=0-0&commended=1');
        expect(findHref(HIGH_HARM_FILTERS)).toBe('/find?harm=50-100');
    });

    it('matches only profiles with a commendation, with or without harm', () => {
        expect(ids(filterProfiles(people, f({ commended: true })))).toEqual([
            'commended-one',
            'commended-harm',
        ]);
        expect(
            ids(filterProfiles(people, f({ commended: true, harm: [0, 0] })))
        ).toEqual(['commended-one']);
        expect(ids(filterProfiles(people, HIGH_HARM_FILTERS))).toEqual([
            'commended-harm',
            'harm-only',
        ]);
    });

    it('counts, labels and removes like the other filters', () => {
        const filters = f({ commended: true });
        expect(activeFilterCount(filters)).toBe(1);
        expect(chosenFilters(filters)).toEqual([
            { group: 'commended', value: '1', label: 'Commended' },
        ]);
        expect(withoutFilter(filters, 'commended', '1').commended).toBe(false);
        expect(resetFilters(filters).commended).toBe(false);
    });

    it('offers the option only when someone is commended, counting within the other filters', () => {
        expect(filterOptions(people, f({})).commended).toEqual([
            {
                value: '1',
                label: 'Commended only',
                count: 2,
                checked: false,
            },
        ]);
        expect(
            filterOptions(people, f({ harm: [0, 0] })).commended[0].count
        ).toBe(1);
        expect(filterOptions([people[0]], f({})).commended).toEqual([]);
        // Still listed when it's on, so it can be turned off.
        expect(
            filterOptions([people[0]], f({ commended: true })).commended
        ).toHaveLength(1);
    });
});

describe('COMMENDED_FILTERS', () => {
    it('leaves out commended officers with documented harm (Jade, 2026-12-21)', () => {
        expect(COMMENDED_FILTERS.commended).toBe(true);
        expect(COMMENDED_FILTERS.harm).toEqual([0, 0]);
    });
});

describe('tag filter (Jade, 2026-12-21)', () => {
    it('reads ?tag=, trimmed and without repeats, and round-trips', () => {
        expect(
            parseFilters({ tag: [' shooting ', 'Shooting', 'Bail'] }).tags
        ).toEqual(['shooting', 'Bail']);
        expect(parseFilters({ tag: 'x'.repeat(101) }).tags).toEqual([]);
        const filters = f({ q: 'doe', tags: ['pregnant woman'] });
        const query = filtersToQuery(filters);
        expect(query).toBe('q=doe&tag=pregnant+woman');
        expect(
            parseFilters(Object.fromEntries(new URLSearchParams(query)))
        ).toEqual(filters);
    });

    it('keeps old links working: no ?tag= means no tag filter', () => {
        expect(parseFilters({ q: 'x' }).tags).toEqual([]);
        expect(EMPTY_FILTERS.tags).toEqual([]);
    });

    it('matches a whole keyword, ignoring case, never part of one', () => {
        expect(
            ids(filterProfiles(profiles, f({ tags: ['SHOOTING'] })))
        ).toEqual(['jane-roe', 'john-doe']);
        expect(ids(filterProfiles(profiles, f({ tags: ['shoot'] })))).toEqual(
            []
        );
        expect(
            ids(filterProfiles(profiles, f({ tags: ['restraint', 'bail'] })))
        ).toEqual(['john-doe', 'ann-lee']);
    });

    it('counts, labels and removes like the other filters', () => {
        const filters = f({ tags: ['handcuffed'], commended: true });
        expect(activeFilterCount(filters)).toBe(2);
        expect(chosenFilters(filters)).toContainEqual({
            group: 'tags',
            value: 'handcuffed',
            label: 'Tag: Handcuffed',
        });
        expect(withoutFilter(filters, 'tags', 'handcuffed').tags).toEqual([]);
        expect(resetFilters(filters).tags).toEqual([]);
        expect(resultsSummary(1, 4, f({ tags: ['x'] }))).toBe(
            '1 of 4 profiles matches your filters'
        );
    });

    it('links a pill to /find with only that tag', () => {
        expect(tagHref('MADD Hero')).toBe('/find?tag=MADD+Hero');
    });
});

describe('tagLabel', () => {
    it('capitalizes the first letter and keeps the rest as stored', () => {
        expect(tagLabel('pregnant woman')).toBe('Pregnant woman');
        expect(tagLabel('jail surveillance video')).toBe(
            'Jail surveillance video'
        );
        expect(tagLabel('MADD Hero')).toBe('MADD Hero');
        expect(tagLabel('COPS')).toBe('COPS');
        expect(tagLabel('Riverside County Sheriff')).toBe(
            'Riverside County Sheriff'
        );
        expect(tagLabel(' 911 call')).toBe('911 call');
        expect(tagLabel('')).toBe('');
    });
});
