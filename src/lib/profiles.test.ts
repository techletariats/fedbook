import { describe, expect, it } from 'vitest';
import { fixtureProfiles } from '@/test/fixtures';
import { defaultPhotoUrl } from './photos';
import {
    avatarPhoto,
    findPath,
    findById,
    formatDate,
    formatMoney,
    newestFirst,
    recentlyAdded,
    featuredProfiles,
    hasPhoto,
    listPath,
    locationLabel,
    photoSrc,
    profilePath,
    publicProfiles,
    roleCounts,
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
    position: 'Officer',
    employment: { employed: 'unknown' },
    department: 'Springfield Police Department',
    departmentUrl: 'https://example.gov',
    state: 'IL',
    city: 'Springfield',
    district: '',
    districtUrl: '',
    keywords: ['Shooting', 'Suspension'],
    details: [],
    image: '',
    events: [],
    sources: [],
    media: [],
};

describe('stored data', () => {
    it('knows when every profile was added', () => {
        for (const p of fixtureProfiles())
            expect(p.added, p.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('returns undefined for an unknown id', () => {
        expect(findById(fixtureProfiles(), 'nobody')).toBeUndefined();
    });

    it('gives every profile a hyphenated id, so it never looks like a state', () => {
        for (const p of fixtureProfiles()) expect(p.id).toContain('-');
    });

    it('gives every profile at least one source', () => {
        for (const p of fixtureProfiles()) {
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
            position: 'Judge',
            state: 'OH',
            city: 'Columbus',
            keywords: ['Community Service'],
            details: [{ label: 'Selection', value: 'Elected' }],
        },
        {
            ...base,
            id: 'jim-poe',
            name: 'Jim Poe',
            district: 'Third Precinct',
            districtUrl: 'https://news.example/p',
        },
    ];

    it.each([
        ['', ['jane-roe', 'john-doe', 'jim-poe']],
        ['  ', ['jane-roe', 'john-doe', 'jim-poe']],
        ['third precinct', ['jim-poe']],
        ['jane', ['jane-roe']],
        ['DOE', ['john-doe']],
        ['springfield shooting', ['jane-roe', 'jim-poe']],
        ['community', ['john-doe']],
        ['judges', ['john-doe']],
        ['ohio', ['john-doe']],
        ['columbus elected', ['john-doe']],
        ['illinois', ['jane-roe', 'jim-poe']],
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
        // Police only for now: lists are the find page, with the state selected.
        expect(listPath('police')).toBe('/find');
        expect(listPath('police', 'OH')).toBe('/find?location=Ohio');
        expect(listPath('police', 'NY')).toBe('/find?location=New+York');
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
        expect(photoSrc({ image: '', media: [] })).toBe(
            'https://firebasestorage.googleapis.com/v0/b/fedbook-93c5f.firebasestorage.app/o/profiles%2Fdefault.jpg?alt=media'
        );
        expect(photoSrc({ image: 'a.jpg', media: [] })).toBe(
            'https://firebasestorage.googleapis.com/v0/b/fedbook-93c5f.firebasestorage.app/o/profiles%2Fa.jpg?alt=media'
        );
    });

    it('uses the first licensed photo in its media when there is no headshot', () => {
        const photo = {
            type: 'photo' as const,
            file: 'jane-roe-1.jpg',
            url: 'https://commons.wikimedia.org/wiki/File:X.jpg',
            alt: 'Jane Roe at a podium',
            title: '',
            date: '',
            source: 'Wikimedia Commons',
            credit: 'A Photographer',
            license: 'cc-by-4.0' as const,
            licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        };
        const video = {
            type: 'youtube' as const,
            url: 'https://youtu.be/abcdefghijk',
            videoId: 'abcdefghijk',
            title: 'A video',
            date: '2020-01-01',
            source: '',
        };
        expect(photoSrc({ image: '', media: [video, photo] })).toBe(
            'https://firebasestorage.googleapis.com/v0/b/fedbook-93c5f.firebasestorage.app/o/profiles%2Fmedia%2Fjane-roe-1.jpg?alt=media'
        );
        expect(avatarPhoto({ image: '', media: [video, photo] })).toBe(photo);
        // A headshot wins, and then the media photo isn't the avatar.
        expect(photoSrc({ image: 'a.jpg', media: [photo] })).toBe(
            'https://firebasestorage.googleapis.com/v0/b/fedbook-93c5f.firebasestorage.app/o/profiles%2Fa.jpg?alt=media'
        );
        expect(avatarPhoto({ image: 'a.jpg', media: [photo] })).toBeUndefined();
    });

    it('gives every profile with a licensed photo that photo as its avatar', () => {
        for (const p of fixtureProfiles())
            if (p.media.some((m) => m.type === 'photo'))
                expect(photoSrc(p), p.id).not.toBe(defaultPhotoUrl());
    });

    it('counts profiles per role and builds find paths', () => {
        expect(findPath()).toBe('/find');
        // One public role (PUBLIC_ROLES): no /find/<role> pages, every role links to /find.
        expect(findPath('police')).toBe('/find');
        expect(findPath('judges')).toBe('/find');
        expect(roleCounts([base, { ...base, role: 'judges' }, base])).toEqual([
            { role: 'police', count: 2 },
            { role: 'judges', count: 1 },
            { role: 'prosecutors', count: 0 },
            { role: 'politicians', count: 0 },
        ]);
    });
});

describe('recentlyAdded', () => {
    const p = (id: string, added?: string): Profile => ({ ...base, id, added });

    it('takes the newest by date, whatever their role or place in the files', () => {
        const list = newestFirst([
            p('old-one', '2020-06-23'),
            p('new-one', '2026-12-13'),
            p('newer-row-same-day', '2026-12-13'),
            p('middle-one', '2026-12-05'),
        ]);
        expect(recentlyAdded(list, 3).map((x) => x.id)).toEqual([
            'newer-row-same-day',
            'new-one',
            'middle-one',
        ]);
    });

    it('puts profiles without a date last, and leaves the list it was given alone', () => {
        const list = [p('no-date'), p('dated-one', '2026-12-02')];
        expect(recentlyAdded(list, 5)[0].id).toBe('dated-one');
        expect(list[0].id).toBe('no-date');
    });
});

describe('publicProfiles', () => {
    it('keeps only the public roles (police for now)', () => {
        const list = [
            base,
            { ...base, id: 'a-judge', role: 'judges' as const },
            { ...base, id: 'a-mayor', role: 'politicians' as const },
            { ...base, id: 'a-da', role: 'prosecutors' as const },
        ];
        expect(publicProfiles(list).map((p) => p.id)).toEqual([base.id]);
    });
});

describe('featuredProfiles', () => {
    const p = (id: string, added: string, image?: string): Profile => ({
        ...base,
        id,
        added,
        image: image ?? '',
    });

    it('puts the newest with a photo first, then fills with the newest without', () => {
        const list = newestFirst([
            p('new-no-photo', '2026-12-21'),
            p('old-photo', '2020-06-23', 'old-photo.jpg'),
            p('mid-photo', '2026-12-05', 'mid-photo.jpg'),
            p('mid-no-photo', '2026-12-04'),
        ]);
        expect(featuredProfiles(list, 3).map((x) => x.id)).toEqual([
            'mid-photo',
            'old-photo',
            'new-no-photo',
        ]);
    });

    it('counts a licensed media photo as a photo', () => {
        expect(hasPhoto({ ...base, image: '', media: [] })).toBe(false);
        expect(hasPhoto({ ...base, image: 'jane-roe.jpg' })).toBe(true);
    });
});
