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
                state: 'mn',
                status: 'fired',
                topic: ['Shooting', 'shooting', ' Restraint '],
            })
        ).toEqual({
            q: 'floyd',
            roles: ['police', 'judges'],
            states: ['MN'],
            statuses: ['fired'],
            topics: ['Shooting', 'Restraint'],
        });
    });

    it('drops values it does not know, without failing', () => {
        expect(
            parseFilters({
                role: ['sheriffs', 'police', 'police'],
                state: ['zz', 'Ohio', 'oh'],
                status: 'gone',
                topic: ['', 'x'.repeat(101)],
            })
        ).toEqual(f({ roles: ['police'], states: ['OH'] }));
    });

    it('reads an empty query as no filters', () => {
        expect(parseFilters({})).toEqual(EMPTY_FILTERS);
    });

    it('caps how many topics a URL can ask for', () => {
        const topic = Array.from({ length: 30 }, (_, i) => `t${i}`);
        expect(parseFilters({ topic }).topics).toHaveLength(20);
    });
});

describe('filtersToQuery and findHref', () => {
    it('round-trips through parseFilters', () => {
        const filters = f({
            q: 'police brutality',
            roles: ['police'],
            states: ['MN', 'OH'],
            statuses: ['convicted'],
            topics: ['George Floyd'],
        });
        const query = filtersToQuery(filters);
        expect(query).toBe(
            'q=police+brutality&role=police&state=mn&state=oh&status=convicted&topic=George+Floyd'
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

    it('puts a fixed role in the path and leaves it out of the query', () => {
        expect(findHref(EMPTY_FILTERS, 'police')).toBe('/find/police');
        expect(
            findHref(
                f({ q: 'floyd', roles: ['police'], states: ['MN'] }),
                'police'
            )
        ).toBe('/find/police?q=floyd&state=mn');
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
        [{ states: ['MN'] }, ['john-doe', 'ann-lee']],
        [{ states: ['MN'], roles: ['police'] }, ['john-doe']],
        [{ statuses: ['fired', 'convicted'] }, ['jane-roe', 'john-doe']],
        [{ topics: ['SHOOTING'] }, ['jane-roe', 'john-doe']],
        [{ topics: ['restraint', 'bail'] }, ['john-doe', 'ann-lee']],
        [{ q: 'doe', topics: ['shooting'] }, ['john-doe']],
        [{ q: 'doe', roles: ['judges'] }, []],
    ])('%o', (over, expected) => {
        expect(ids(filterProfiles(profiles, f(over)))).toEqual(expected);
    });
});

describe('filterOptions', () => {
    it('counts every option with nothing chosen', () => {
        const o = filterOptions(profiles, EMPTY_FILTERS);
        expect(o.roles.map((r) => [r.value, r.count])).toEqual([
            ['police', 3],
            ['judges', 1],
            ['prosecutors', 0],
            ['politicians', 0],
        ]);
        expect(o.states.map((s) => [s.value, s.label, s.count])).toEqual([
            ['il', 'Illinois', 1],
            ['mn', 'Minnesota', 2],
        ]);
        expect(o.statuses.map((s) => [s.value, s.count])).toEqual([
            ['fired', 1],
            ['convicted', 1],
        ]);
        // Most used first, case folded together, the first spelling kept.
        expect(o.topics.map((t) => [t.label, t.count])).toEqual([
            ['Shooting', 2],
            ['Bail', 1],
            ['Restraint', 1],
        ]);
    });

    it('counts a group without its own choices, but with the others', () => {
        const o = filterOptions(
            profiles,
            f({ roles: ['police'], states: ['MN'] })
        );
        // Roles: profiles in Minnesota, by role.
        expect(o.roles.find((r) => r.value === 'judges')).toMatchObject({
            count: 1,
            checked: false,
        });
        expect(o.roles.find((r) => r.value === 'police')).toMatchObject({
            count: 1,
            checked: true,
        });
        // States: police, by state.
        expect(o.states.map((s) => [s.value, s.count, s.checked])).toEqual([
            ['il', 1, false],
            ['mn', 1, true],
        ]);
    });

    it('keeps a chosen topic listed even when no profile has it', () => {
        const o = filterOptions(profiles, f({ topics: ['Unknown thing'] }));
        expect(o.topics.at(-1)).toEqual({
            value: 'Unknown thing',
            label: 'Unknown thing',
            count: 0,
            checked: true,
        });
    });
});

describe('helpers', () => {
    const filters = f({
        q: 'doe',
        roles: ['police'],
        states: ['MN'],
        topics: ['Shooting'],
    });

    it('counts, removes and resets filters', () => {
        expect(activeFilterCount(filters)).toBe(3);
        expect(withoutFilter(filters, 'states', 'MN').states).toEqual([]);
        expect(resetFilters(filters)).toEqual(f({ q: 'doe' }));
    });

    it('labels the chosen filters', () => {
        expect(chosenFilters(filters)).toEqual([
            { group: 'roles', value: 'police', label: 'Police' },
            { group: 'states', value: 'MN', label: 'Minnesota' },
            { group: 'topics', value: 'Shooting', label: 'Shooting' },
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
