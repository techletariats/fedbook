import { describe, expect, it } from 'vitest';
import {
    buildProfiles,
    columnLabel,
    CORE_COLUMNS,
    MEDIA_COLUMNS,
    parseCsv,
    postHandle,
    type BuildInput,
} from './profile-data';

describe('parseCsv', () => {
    it('reads quoted commas, quotes and line breaks', () => {
        const text = 'a,b,c\r\n1,"two, ""2""","three\nlines"\r\n';
        expect(parseCsv(text)).toEqual([
            ['a', 'b', 'c'],
            ['1', 'two, "2"', 'three\nlines'],
        ]);
    });

    it('drops a byte-order mark and blank rows', () => {
        expect(parseCsv('﻿a,b\n,\n\n1,2')).toEqual([
            ['a', 'b'],
            ['1', '2'],
        ]);
    });
});

const header = CORE_COLUMNS.join(',');
const row = (over: Partial<Record<string, string>> = {}) => {
    const v: Record<string, string> = {
        id: 'jane-roe',
        name: 'Jane Roe',
        title: 'Police Officer',
        department: 'Springfield PD',
        department_url: 'https://example.gov',
        state: 'il',
        city: 'Springfield',
        keywords: 'Shooting; Suspension',
        summary: '',
        summary_url: '',
        summary_source: '',
        status: '',
        status_date: '',
        status_url: '',
        ...over,
    };
    return CORE_COLUMNS.map((c) => `"${v[c] ?? ''}"`).join(',');
};
const sourcesHeader = 'profile_id,url,title,date';
const oneSource = `${sourcesHeader}\njane-roe,https://news.example/a,A story,2020-01-02`;

const eventsHeader = 'profile_id,date,type,description,url,amount';

const build = (over: Partial<BuildInput>) =>
    buildProfiles({
        roles: { police: `${header}\n${row()}` },
        sources: oneSource,
        events: eventsHeader,
        imageFor: () => '',
        ...over,
    });

describe('buildProfiles', () => {
    it('builds a profile with its sources, newest first', () => {
        const { profiles, errors } = build({
            sources: `${oneSource}\njane-roe,https://youtu.be/x,B video,2021-05-06`,
        });
        expect(errors).toEqual([]);
        expect(profiles).toHaveLength(1);
        expect(profiles[0]).toMatchObject({
            id: 'jane-roe',
            role: 'police',
            state: 'IL',
            city: 'Springfield',
            keywords: ['Shooting', 'Suspension'],
            details: [],
        });
        expect(profiles[0].summary).toBeUndefined();
        expect(profiles[0].sources.map((s) => s.date)).toEqual([
            '2021-05-06',
            '2020-01-02',
        ]);
    });

    it('turns extra columns into details and skips empty ones', () => {
        const { profiles, errors } = build({
            roles: {
                judges: `${header},selection,appointed_by\n${row()},Elected,`,
            },
        });
        expect(errors).toEqual([]);
        expect(profiles[0].role).toBe('judges');
        expect(profiles[0].details).toEqual([
            { label: 'Selection', value: 'Elected' },
        ]);
    });

    it('reads a district with its source, not as a detail', () => {
        const { profiles, errors } = build({
            roles: {
                police: `${header},district,district_url\n${row()},Third Precinct,https://news.example/p`,
            },
        });
        expect(errors).toEqual([]);
        expect(profiles[0]).toMatchObject({
            district: 'Third Precinct',
            districtUrl: 'https://news.example/p',
            details: [],
        });
    });

    it.each([
        ['Third Precinct,', 'district has no district_url'],
        [',https://news.example/p', 'district is empty'],
        ['Third Precinct,news', `district_url isn't a web address`],
    ])('refuses the district "%s"', (cells, message) => {
        const { errors } = build({
            roles: {
                police: `${header},district,district_url\n${row()},${cells}`,
            },
        });
        expect(errors.join('\n')).toContain(message);
    });

    it('leaves the district empty when the file has no such column', () => {
        const { profiles } = build({});
        expect(profiles[0]).toMatchObject({ district: '', districtUrl: '' });
    });

    it('names a summary after its site when no source name is given', () => {
        const { profiles } = build({
            roles: {
                police: `${header}\n${row({ summary: 'Text', summary_url: 'https://www.wikipedia.org/x' })}`,
            },
            sources: sourcesHeader,
        });
        expect(profiles[0].summary).toEqual({
            text: 'Text',
            url: 'https://www.wikipedia.org/x',
            source: 'wikipedia.org',
        });
    });

    it.each([
        [{ summary: 'A claim' }, 'summary has no summary_url'],
        [{ summary_url: 'https://x.org' }, 'summary is empty'],
        [{ id: 'Jane Roe' }, 'must be lowercase words'],
        [{ id: 'oh' }, 'must be lowercase words'],
        [{ state: 'Ohio' }, 'two-letter code'],
        [{ status: 'fired' }, 'status_date'],
        [
            { status: 'fired', status_date: '2020-01-01' },
            'status needs a status_url',
        ],
        [
            {
                status: 'gone',
                status_date: '2020-01-01',
                status_url: 'https://a.org',
            },
            'must be one of',
        ],
        [{ name: '' }, 'name is empty'],
        [{ department_url: 'example.gov' }, "department_url isn't"],
    ])('rejects %o', (over, message) => {
        const { errors } = build({
            roles: { police: `${header}\n${row(over)}` },
        });
        expect(errors.join('\n')).toContain(message);
    });

    it('rejects duplicate ids across files', () => {
        const { errors } = build({
            roles: {
                police: `${header}\n${row()}`,
                judges: `${header}\n${row()}`,
            },
        });
        expect(errors.join('\n')).toContain('already used');
    });

    it('rejects a missing column', () => {
        const { errors } = build({ roles: { police: 'id,name\njane-roe,J' } });
        expect(errors[0]).toContain('missing column(s) title');
    });

    it.each([
        ['nobody,https://a.org,T,2020-01-01', 'no profile has the id'],
        ['jane-roe,a.org,T,2020-01-01', "url isn't"],
        ['jane-roe,https://a.org,,2020-01-01', 'title is empty'],
        ['jane-roe,https://a.org,T,Jun 1 2020', 'YYYY-MM-DD'],
        ['jane-roe,https://a.org,T,2020-02-30', 'YYYY-MM-DD'],
        ['jane-roe,https://news.example/a,T,2020-01-01', 'listed twice'],
    ])('rejects the source %s', (line, message) => {
        const { errors } = build({ sources: `${oneSource}\n${line}` });
        expect(errors.join('\n')).toContain(message);
    });

    it('reads status and a dated timeline, oldest first, with amounts', () => {
        const { profiles, errors } = build({
            roles: {
                police: `${header}\n${row({ status: 'fired', status_date: '2021-02-03', status_url: 'https://a.org/s' })}`,
            },
            events: `${eventsHeader}
jane-roe,2022-01-01,settlement,City settled.,https://a.org/2,"$1,500,000"
jane-roe,2020-05-01,incident,It happened.,https://a.org/1,`,
        });
        expect(errors).toEqual([]);
        expect(profiles[0].status).toEqual({
            value: 'fired',
            date: '2021-02-03',
            url: 'https://a.org/s',
        });
        expect(profiles[0].events).toEqual([
            {
                date: '2020-05-01',
                type: 'incident',
                description: 'It happened.',
                url: 'https://a.org/1',
            },
            {
                date: '2022-01-01',
                type: 'settlement',
                description: 'City settled.',
                url: 'https://a.org/2',
                amount: 1500000,
            },
        ]);
    });

    it.each([
        ['nobody,2020-01-01,fired,D,https://a.org,', 'no profile has the id'],
        ['jane-roe,2020-01-01,arrested,D,https://a.org,', 'must be one of'],
        ['jane-roe,2020-01-01,fired,,https://a.org,', 'description is empty'],
        ['jane-roe,2020-01-01,fired,D,,', 'every event needs a source'],
        [
            'jane-roe,2020-01-01,settlement,D,https://a.org,lots',
            'whole dollars',
        ],
    ])('rejects the event %s', (line, message) => {
        const { errors } = build({ events: `${eventsHeader}\n${line}` });
        expect(errors.join('\n')).toContain(message);
    });

    it('rejects a profile with no source at all', () => {
        const { errors } = build({ sources: sourcesHeader });
        expect(errors.join('\n')).toContain('every profile needs a source');
    });
});

const mediaHeader = MEDIA_COLUMNS.join(',');
const media = (over: Partial<Record<string, string>> = {}) => {
    const v: Record<string, string> = {
        profile_id: 'jane-roe',
        type: 'photo',
        url: 'https://commons.wikimedia.org/wiki/File:Jane_Roe.jpg',
        file: 'jane-roe-2020.jpg',
        title: '',
        date: '',
        source: 'Wikimedia Commons',
        credit: 'Pat Photographer',
        license: 'cc-by-4.0',
        license_url: 'https://creativecommons.org/licenses/by/4.0/',
        alt: 'Jane Roe at a press conference',
        text: '',
        ...over,
    };
    return MEDIA_COLUMNS.map((c) => `"${v[c] ?? ''}"`).join(',');
};
const withMedia = (
    rows: string[],
    sizes: Record<string, number> = { 'jane-roe-2020.jpg': 120_000 }
) =>
    build({
        media: [mediaHeader, ...rows].join('\n'),
        mediaFileSize: (file) => sizes[file],
    });

describe('added', () => {
    const withAdded = (added: string) =>
        build({ roles: { police: `${header},added\n${row()},${added}` } });

    it('keeps the day a profile was added, without showing it as a detail', () => {
        const { profiles, errors } = withAdded('2026-12-13');
        expect(errors).toEqual([]);
        expect(profiles[0].added).toBe('2026-12-13');
        expect(profiles[0].details).toEqual([]);
    });

    it('refuses a row without a real date', () => {
        expect(withAdded('').errors.join()).toContain('added');
        expect(withAdded('12/13/2026').errors.join()).toContain('added');
    });
});

describe('media.csv', () => {
    it('is optional, and an empty file gives every profile no media', () => {
        expect(build({}).profiles[0].media).toEqual([]);
        const { profiles, errors } = withMedia([]);
        expect(errors).toEqual([]);
        expect(profiles[0].media).toEqual([]);
    });

    it('reads each type, newest first with undated photos last', () => {
        const { profiles, errors } = withMedia([
            media(),
            media({
                type: 'youtube',
                url: 'https://www.youtube.com/watch?v=abc_DEF-123',
                file: '',
                title: 'Body camera video',
                date: '2020-06-01',
                source: 'City of Springfield',
                credit: '',
                license: '',
                license_url: '',
                alt: '',
            }),
            media({
                type: 'article',
                url: 'https://www.news.example/story',
                file: '',
                title: 'Officer fired',
                date: '2021-01-02',
                source: '',
                credit: '',
                license: '',
                license_url: '',
                alt: '',
            }),
            media({
                type: 'tweet',
                url: 'https://x.com/SpringfieldPD/status/123456',
                file: '',
                date: '2020-06-02',
                source: '',
                credit: '',
                license: '',
                license_url: '',
                alt: '',
                text: 'The officer has been placed on leave.',
            }),
        ]);
        expect(errors).toEqual([]);
        expect(profiles[0].media).toEqual([
            {
                type: 'article',
                url: 'https://www.news.example/story',
                title: 'Officer fired',
                date: '2021-01-02',
                source: 'news.example',
            },
            {
                type: 'tweet',
                url: 'https://x.com/SpringfieldPD/status/123456',
                source: '@SpringfieldPD',
                date: '2020-06-02',
                text: 'The officer has been placed on leave.',
                title: '',
            },
            {
                type: 'youtube',
                url: 'https://www.youtube.com/watch?v=abc_DEF-123',
                videoId: 'abc_DEF-123',
                title: 'Body camera video',
                date: '2020-06-01',
                source: 'City of Springfield',
            },
            {
                type: 'photo',
                file: 'jane-roe-2020.jpg',
                url: 'https://commons.wikimedia.org/wiki/File:Jane_Roe.jpg',
                alt: 'Jane Roe at a press conference',
                title: '',
                date: '',
                source: 'Wikimedia Commons',
                credit: 'Pat Photographer',
                license: 'cc-by-4.0',
                licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
            },
        ]);
    });

    it('takes a public-domain photo without a license_url', () => {
        const { errors } = withMedia([
            media({ license: 'public-domain', license_url: '' }),
        ]);
        expect(errors).toEqual([]);
    });

    it('takes a credited still from a video, and refuses one without a credit', () => {
        const still = { license: 'video-still', license_url: '' };
        expect(withMedia([media(still)]).errors).toEqual([]);
        expect(
            withMedia([media({ ...still, credit: '' })]).errors.join('\n')
        ).toContain('every photo needs a credit');
    });

    it.each([
        [{ license: '' }, 'must be one that allows reuse'],
        [{ license: 'cc-by-nc-4.0' }, 'must be one that allows reuse'],
        [{ license: 'all-rights-reserved' }, 'must be one that allows reuse'],
        [{ license_url: '' }, 'license_url is required'],
        [{ credit: '' }, 'every photo needs a credit'],
        [{ alt: '' }, 'alt is empty'],
        [{ file: '' }, 'must be a lowercase .jpg'],
        [{ file: '../secret.jpg' }, 'must be a lowercase .jpg'],
        [{ file: 'https://example.com/a.jpg' }, 'must be a lowercase .jpg'],
        [{ file: 'missing-photo.jpg' }, "doesn't exist"],
        [{ file: 'huge-photo.jpg' }, 'resize it'],
        [{ url: '' }, "url isn't a web address"],
        [{ date: '2020' }, 'YYYY-MM-DD'],
        [{ text: 'Words' }, 'text is only for posts'],
        [{ type: 'gif' }, 'must be one of: photo, youtube, article, tweet'],
        [{ profile_id: 'nobody' }, 'no profile has the id'],
    ])('rejects the photo %o', (over, message) => {
        const { errors } = withMedia([media(over)], {
            'jane-roe-2020.jpg': 1000,
            'huge-photo.jpg': 2_000_000,
        });
        expect(errors.join('\n')).toContain(message);
    });

    const blank = { file: '', credit: '', license: '', license_url: '' };
    it.each([
        [
            { type: 'youtube', url: 'https://vimeo.com/1', date: '2020-01-01' },
            "isn't a YouTube video link",
        ],
        [
            {
                type: 'youtube',
                url: 'https://youtu.be/abc_DEF-123',
                date: '2020-01-01',
                title: '',
            },
            'it names the video player',
        ],
        [
            {
                type: 'youtube',
                url: 'https://youtu.be/abc_DEF-123',
                title: 'T',
            },
            'YYYY-MM-DD',
        ],
        [
            { type: 'article', url: 'https://a.org/x', date: '2020-01-01' },
            'title is empty',
        ],
        [
            {
                type: 'article',
                url: 'https://a.org/x',
                date: '2020-01-01',
                title: 'T',
                file: 'jane-roe-2020.jpg',
            },
            'file is only for photos',
        ],
        [
            {
                type: 'tweet',
                url: 'https://x.com/SpringfieldPD',
                date: '2020-01-01',
            },
            'must link to one post',
        ],
        [
            {
                type: 'tweet',
                url: 'https://x.com.evil.example/a/status/1',
                date: '2020-01-01',
            },
            'must link to one post',
        ],
    ])('rejects %o', (over, message) => {
        const { errors } = withMedia([media({ ...blank, ...over })]);
        expect(errors.join('\n')).toContain(message);
    });

    it('rejects the same link twice on one profile', () => {
        const { errors } = withMedia([media(), media()]);
        expect(errors.join('\n')).toContain('listed twice');
    });

    it('rejects a missing column', () => {
        const { errors } = withMedia([]);
        expect(errors).toEqual([]);
        const missing = build({ media: 'profile_id,type,url\n' });
        expect(missing.errors[0]).toContain('missing column(s) file');
    });

    it("does not count media as a profile's source", () => {
        const { errors } = build({
            sources: sourcesHeader,
            media: `${mediaHeader}\n${media()}`,
            mediaFileSize: () => 1000,
        });
        expect(errors.join('\n')).toContain('every profile needs a source');
    });
});

describe('postHandle', () => {
    it.each([
        ['https://x.com/SpringfieldPD/status/123', 'SpringfieldPD'],
        ['https://twitter.com/a_b/status/1/', 'a_b'],
        ['https://mobile.twitter.com/a/status/1', 'a'],
        ['https://x.com/a/status/1/photo/1', null],
        ['https://x.com/a', null],
        ['nope', null],
    ])('postHandle(%s)', (url, handle) => {
        expect(postHandle(url)).toBe(handle);
    });
});

describe('columnLabel', () => {
    it('makes a header readable', () => {
        expect(columnLabel('appointed_by')).toBe('Appointed by');
    });
});
