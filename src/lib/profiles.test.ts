import { describe, expect, it } from 'vitest';
import {
    bundledProfiles,
    avatarPhoto,
    findPath,
    findById,
    formatDate,
    formatMoney,
    newestFirst,
    recentlyAdded,
    listPath,
    locationLabel,
    photoSrc,
    profilePath,
    roleCounts,
    statesFor,
    withNewlyBundled,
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
        for (const p of bundledProfiles())
            expect(p.added, p.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('returns undefined for an unknown id', () => {
        expect(findById(bundledProfiles(), 'nobody')).toBeUndefined();
    });

    it('gives every profile a hyphenated id, so it never looks like a state', () => {
        for (const p of bundledProfiles()) expect(p.id).toContain('-');
    });

    it('gives every profile at least one source', () => {
        for (const p of bundledProfiles()) {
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
        expect(photoSrc({ image: '', media: [] })).toBe(
            '/profiles/default.jpg'
        );
        expect(photoSrc({ image: 'a.jpg', media: [] })).toBe('/profiles/a.jpg');
    });

    it('uses the first licensed photo from media.csv when there is no headshot', () => {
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
            '/profiles/media/jane-roe-1.jpg'
        );
        expect(avatarPhoto({ image: '', media: [video, photo] })).toBe(photo);
        // A headshot wins, and then the media photo isn't the avatar.
        expect(photoSrc({ image: 'a.jpg', media: [photo] })).toBe(
            '/profiles/a.jpg'
        );
        expect(avatarPhoto({ image: 'a.jpg', media: [photo] })).toBeUndefined();
    });

    it('gives every profile with a licensed photo that photo as its avatar', () => {
        for (const p of bundledProfiles())
            if (p.media.some((m) => m.type === 'photo'))
                expect(photoSrc(p), p.id).not.toBe('/profiles/default.jpg');
    });

    it('counts profiles per role and builds find paths', () => {
        expect(findPath()).toBe('/find');
        expect(findPath('judges')).toBe('/find/judges');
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

    it('uses the bundled date for stored copies that have none yet', () => {
        const stored = newestFirst(bundledProfiles());
        const undated = stored.map((x) => ({ ...x, added: undefined }));
        expect(recentlyAdded(undated, 5).map((x) => x.id)).toEqual(
            recentlyAdded(stored, 5).map((x) => x.id)
        );
    });

    it('puts profiles without a date last, and leaves the list it was given alone', () => {
        const list = [p('no-date'), p('dated-one', '2026-12-02')];
        expect(recentlyAdded(list, 5)[0].id).toBe('dated-one');
        expect(list[0].id).toBe('no-date');
    });
});

describe('withNewlyBundled', () => {
    const all = bundledProfiles();

    it('adds profiles the stored copy is missing, as the newest', () => {
        const merged = withNewlyBundled(all.slice(0, -2), all);
        expect(merged).toEqual(all);
        expect(newestFirst(merged)[0].id).toBe(all[all.length - 1].id);
    });

    it('keeps the stored version of a profile that is in both, and ones only stored', () => {
        const edited = { ...all[0], title: 'Edited in Firestore' };
        const onlyStored = { ...all[1], id: 'only-stored' };
        const merged = withNewlyBundled([edited, onlyStored], [all[0]]);
        expect(merged).toEqual([edited, onlyStored]);
    });
});
