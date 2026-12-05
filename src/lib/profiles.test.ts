import { describe, expect, it } from 'vitest';
import {
    allProfiles,
    FEATURED_IDS,
    findProfile,
    formatDate,
    formatMoney,
    listPath,
    locationLabel,
    photoSrc,
    profilePath,
    statesFor,
    searchProfiles,
    siteName,
    youTubeId,
    type Profile,
} from './profiles';

const base: Profile = {
    id: 'jane-roe',
    role: 'police',
    name: 'Jane Roe',
    title: 'Police Officer',
    department: 'Springfield Police Department',
    departmentUrl: 'https://example.gov',
    state: 'IL',
    city: 'Springfield',
    keywords: ['Shooting', 'Suspension'],
    details: [],
    image: '',
    events: [],
    sources: [],
    media: [],
};

describe('stored data', () => {
    it('has every featured profile', () => {
        for (const id of FEATURED_IDS) expect(findProfile(id)).toBeDefined();
    });

    it('returns undefined for an unknown id', () => {
        expect(findProfile('nobody')).toBeUndefined();
    });

    it('gives every profile a hyphenated id, so it never looks like a state', () => {
        for (const p of allProfiles()) expect(p.id).toContain('-');
    });

    it('gives every profile at least one source', () => {
        for (const p of allProfiles()) {
            const links = [p.summary?.url, ...p.sources.map((s) => s.url)];
            expect(links.filter(Boolean).length, p.id).toBeGreaterThan(0);
        }
    });
});

describe('searchProfiles', () => {
    const profiles: Profile[] = [
        base,
        {
            ...base,
            id: 'john-doe',
            name: 'John Doe',
            role: 'judges',
            title: 'Judge',
            state: 'OH',
            city: 'Columbus',
            keywords: ['Community Service'],
            details: [{ label: 'Selection', value: 'Elected' }],
        },
    ];

    it.each([
        ['', ['jane-roe', 'john-doe']],
        ['  ', ['jane-roe', 'john-doe']],
        ['jane', ['jane-roe']],
        ['DOE', ['john-doe']],
        ['springfield shooting', ['jane-roe']],
        ['community', ['john-doe']],
        ['judges', ['john-doe']],
        ['ohio', ['john-doe']],
        ['columbus elected', ['john-doe']],
        ['illinois', ['jane-roe']],
        ['nobody', []],
    ])('"%s" finds %o', (q, ids) => {
        expect(searchProfiles(profiles, q).map((p) => p.id)).toEqual(ids);
    });
});

describe('helpers', () => {
    it.each([
        ['https://www.youtube.com/watch?v=vksEJR9EPQ8', 'vksEJR9EPQ8'],
        ['https://m.youtube.com/watch?v=abc_DEF-123', 'abc_DEF-123'],
        ['https://youtu.be/abc_DEF-123', 'abc_DEF-123'],
        ['https://www.youtube.com/shorts/abc_DEF-123', 'abc_DEF-123'],
        ['https://www.youtube.com/watch?v=short', null],
        ['https://youtube.com.evil.example/watch?v=abc_DEF-123', null],
        ['https://example.com/story?v=2', null],
        ['not a url', null],
    ])('youTubeId(%s)', (url, id) => expect(youTubeId(url)).toBe(id));

    it('names the site without www', () => {
        expect(siteName('https://www.nytimes.com/2018/x.html')).toBe(
            'nytimes.com'
        );
    });

    it('formats dates without shifting the day', () => {
        expect(formatDate('2020-06-01')).toBe('Jun 1, 2020');
    });

    it('builds paths', () => {
        expect(profilePath(base)).toBe('/police/jane-roe');
        expect(listPath('police')).toBe('/police');
        expect(listPath('judges', 'OH')).toBe('/judges/oh');
    });

    it.each([
        [{ city: 'Menomonie', state: 'WI' }, 'Menomonie, WI'],
        [{ city: '', state: 'WI' }, 'Wisconsin'],
        [{ city: 'Somewhere', state: '' }, 'Somewhere'],
        [{ city: '', state: '' }, ''],
    ] as const)('locationLabel(%o)', (p, label) => {
        expect(locationLabel(p)).toBe(label);
    });

    it('lists states for a role, by name, with counts', () => {
        const profiles: Profile[] = [
            { ...base, id: 'a-a', state: 'WI' },
            { ...base, id: 'b-b', state: 'AL' },
            { ...base, id: 'c-c', state: 'WI' },
            { ...base, id: 'd-d', state: '' },
            { ...base, id: 'e-e', role: 'judges', state: 'CA' },
        ];
        expect(statesFor(profiles, 'police')).toEqual([
            { state: 'AL', count: 1 },
            { state: 'WI', count: 2 },
        ]);
    });

    it('formats money', () => {
        expect(formatMoney(1500000)).toBe('$1,500,000');
    });

    it('falls back to the default photo', () => {
        expect(photoSrc({ image: '' })).toBe('/profiles/default.jpg');
        expect(photoSrc({ image: 'a.jpg' })).toBe('/profiles/a.jpg');
    });
});
