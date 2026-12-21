import { describe, expect, it } from 'vitest';

import { fixtureProfiles } from '@/test/fixtures';
import {
    EVENT_TYPES,
    MAX_PHOTO_BYTES,
    NO_RECORD_LABEL,
    isRealDate,
    recordLineParts,
    postHandle,
    validateProfile,
    youTubeId,
    type ProfileRecord,
} from './profile-data';

const base = (): Record<string, unknown> => ({
    id: 'jane-roe',
    role: 'police',
    name: 'Jane Roe',
    position: 'Officer',
    department: 'Springfield Police Department',
    departmentUrl: 'https://example.gov',
    state: 'il',
    city: 'Springfield',
    district: '',
    districtUrl: '',
    keywords: [' Shooting ', ''],
    details: [],
    added: '2026-12-01',
    image: '',
    events: [],
    sources: [
        { url: 'https://news.example/a', title: 'A', date: '2020-01-01' },
    ],
    media: [],
});

const errorsFor = (patch: Record<string, unknown>) =>
    validateProfile({ ...base(), ...patch }).errors;

describe('validateProfile', () => {
    it('accepts every stored profile unchanged', () => {
        for (const p of fixtureProfiles())
            expect(validateProfile(p), p.id).toEqual({
                profile: p,
                errors: [],
            });
    });

    it('tidies text, the state and keywords', () => {
        const { profile } = validateProfile({ ...base(), name: ' Jane Roe ' });
        expect(profile).toMatchObject({
            name: 'Jane Roe',
            state: 'IL',
            keywords: ['Shooting'],
        });
    });

    it('refuses a bad id, role, empty names and unknown fields', () => {
        const errors = validateProfile({
            ...base(),
            id: 'Jane',
            role: 'sheriffs',
            name: '',
            salary: '1',
        }).errors;
        expect(errors.join('\n')).toMatch(/id "Jane"/);
        expect(errors.join('\n')).toMatch(/role "sheriffs"/);
        expect(errors).toContain('name is empty');
        expect(errors).toContain('unknown field "salary"');
    });

    it('needs a source for every claim', () => {
        expect(errorsFor({ summary: { text: 'Said', url: '' } })).toContain(
            'summary has no url (every claim needs a source)'
        );
        expect(errorsFor({ district: 'Third Precinct' })).toContain(
            'district has no districtUrl (every claim needs a source)'
        );
        expect(
            errorsFor({
                caseStatus: { value: 'convicted', date: '2020-01-01' },
            })
        ).toContain('caseStatus needs a url (every claim needs a source)');
        expect(
            errorsFor({ employment: { employed: 'no', separation: 'fired' } })
        ).toContain(
            'employment.separation needs a url (every claim needs a source)'
        );
        expect(
            errorsFor({
                events: [
                    { date: '2020-01-01', type: 'fired', description: 'x' },
                ],
            })
        ).toContain('events[0]: url is missing (every event needs a source)');
    });

    it('refuses a profile with no source at all', () => {
        expect(errorsFor({ sources: [] })).toContain(
            'has no summary, source or event (every profile needs a source)'
        );
    });

    it('names a summary after its site when no source name is given', () => {
        const { profile } = validateProfile({
            ...base(),
            summary: { text: 'Said.', url: 'https://www.wikipedia.org/x' },
        });
        expect(profile?.summary?.source).toBe('wikipedia.org');
    });

    it('checks the added date and the case status', () => {
        expect(errorsFor({ added: '2026-02-30' }).join()).toMatch(/added/);
        expect(
            errorsFor({
                caseStatus: {
                    value: 'promoted',
                    date: '2020-01-01',
                    url: 'https://a.example',
                },
            }).join()
        ).toMatch(/caseStatus "promoted"/);
    });

    it('checks position and employment', () => {
        expect(errorsFor({ position: '' })).toContain('position is empty');
        expect(errorsFor({ position: 'Former Officer' }).join()).toMatch(
            /without "Former"/
        );
        // A separation needs employed "no" and its source.
        expect(
            errorsFor({
                employment: {
                    employed: 'yes',
                    separation: 'fired',
                    url: 'https://a.example',
                },
            })
        ).toContain(
            'employment.separation needs employed "no" (they left the job)'
        );
        expect(errorsFor({ employment: { employed: 'maybe' } }).join()).toMatch(
            /employment.employed "maybe"/
        );
        expect(
            errorsFor({
                employment: { employed: 'no', date: '2020-02-30' },
            }).join()
        ).toMatch(/employment.date/);
        const { profile } = validateProfile({
            ...base(),
            employment: {
                employed: 'no',
                separation: 'fired',
                date: '2020-01-02',
                url: 'https://a.example',
            },
        });
        expect(profile?.employment).toEqual({
            employed: 'no',
            separation: 'fired',
            date: '2020-01-02',
            url: 'https://a.example',
        });
        // Missing employment means unknown.
        expect(validateProfile(base()).profile?.employment).toEqual({
            employed: 'unknown',
        });
    });

    it('points old fields to their replacements', () => {
        expect(errorsFor({ title: 'Police Officer' }).join()).toMatch(
            /title was replaced by position/
        );
        expect(
            errorsFor({
                status: {
                    value: 'fired',
                    date: '2020-01-01',
                    url: 'https://a',
                },
            }).join()
        ).toMatch(/status was replaced by employment and caseStatus/);
    });

    it('checks an event’s harm and kind', () => {
        const event = {
            date: '2020-01-01',
            type: 'incident',
            description: 'x',
            url: 'https://a.example/e',
        };
        expect(
            validateProfile({
                ...base(),
                events: [{ ...event, harm: 'death', kind: 'violence' }],
            }).profile?.events[0]
        ).toMatchObject({ harm: 'death', kind: 'violence' });
        expect(
            validateProfile({
                ...base(),
                events: [{ ...event, harm: 'animal-cruelty', kind: 'other' }],
            }).profile?.events[0]
        ).toMatchObject({ harm: 'animal-cruelty', kind: 'other' });
        const errors = errorsFor({
            events: [{ ...event, harm: 'bad', kind: 'worse', extra: 1 }],
        }).join('\n');
        expect(errors).toMatch(/harm "bad"/);
        expect(errors).toMatch(/kind "worse"/);
        expect(errors).toMatch(/events\[0\]: unknown field "extra"/);
    });

    it('accepts a sourced commendation, and nothing that would score it', () => {
        const commendation = {
            date: '2019-05-01',
            type: 'commendation',
            description: 'Received the department’s lifesaving award.',
            url: 'https://a.example/award',
        };
        expect(
            validateProfile({ ...base(), events: [commendation] }).profile
                ?.events[0]
        ).toEqual(commendation);
        expect(EVENT_TYPES.commendation).toBe('Commended');
        expect(
            errorsFor({ events: [{ ...commendation, url: '' }] }).join()
        ).toMatch(/every event needs a source/);
        for (const extra of [
            { harm: 'none' },
            { kind: 'other' },
            { confirmation: 'established' },
            { incident: '2019-01-01' },
            { amount: 100 },
        ])
            expect(
                errorsFor({ events: [{ ...commendation, ...extra }] }).join()
            ).toMatch(/a commendation can’t have/);
    });

    it('sorts events oldest first and sources newest first, and reads amounts', () => {
        const { profile } = validateProfile({
            ...base(),
            sources: [
                { url: 'https://a.example', title: 'Old', date: '2019-01-01' },
                { url: 'https://b.example', title: 'New', date: '2021-01-01' },
            ],
            events: [
                {
                    date: '2021-05-01',
                    type: 'settlement',
                    description: 'Settled.',
                    url: 'https://c.example',
                    amount: '$1,500,000',
                },
                {
                    date: '2020-05-01',
                    type: 'incident',
                    description: 'Happened.',
                    url: 'https://d.example',
                },
            ],
        });
        expect(profile?.sources.map((s) => s.title)).toEqual(['New', 'Old']);
        expect(profile?.events.map((e) => e.type)).toEqual([
            'incident',
            'settlement',
        ]);
        expect(profile?.events[1].amount).toBe(1500000);
    });

    it('refuses a YouTube link as a source or an article: videos go in media', () => {
        const yt = 'https://www.youtube.com/watch?v=vksEJR9EPQ8';
        expect(
            errorsFor({
                sources: [{ url: yt, title: 'V', date: '2020-06-01' }],
            }).join()
        ).toMatch(/YouTube video/);
        expect(
            errorsFor({
                media: [
                    {
                        type: 'article',
                        url: yt,
                        title: 'V',
                        date: '2020-06-01',
                    },
                ],
            }).join()
        ).toMatch(/YouTube video/);
    });

    it('refuses the same source twice and a bad amount', () => {
        const s = { url: 'https://a.example', title: 'A', date: '2020-01-01' };
        expect(errorsFor({ sources: [s, s] }).join()).toMatch(/listed twice/);
        expect(
            errorsFor({
                events: [
                    {
                        date: '2020-01-01',
                        type: 'settlement',
                        description: 'x',
                        url: 'https://a.example',
                        amount: '1.5 million',
                    },
                ],
            }).join()
        ).toMatch(/whole dollars/);
    });

    describe('media', () => {
        const photo = {
            type: 'photo',
            file: 'jane-roe-2020.jpg',
            url: 'https://commons.wikimedia.org/wiki/File:X.jpg',
            alt: 'Jane Roe at a hearing',
            title: '',
            date: '',
            source: 'Wikimedia Commons',
            credit: 'A Photographer',
            license: 'cc-by-4.0',
            licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        };

        it('takes each kind, newest first with undated photos last', () => {
            const { profile, errors } = validateProfile({
                ...base(),
                media: [
                    photo,
                    {
                        type: 'youtube',
                        url: 'https://youtu.be/dQw4w9WgXcQ',
                        title: 'Video',
                        date: '2020-01-01',
                    },
                    {
                        type: 'article',
                        url: 'https://www.news.example/a',
                        title: 'Story',
                        date: '2021-01-01',
                    },
                    {
                        type: 'tweet',
                        url: 'https://x.com/SpringfieldPD/status/1',
                        date: '2022-01-01',
                        text: 'Exact words',
                    },
                ],
            });
            expect(errors).toEqual([]);
            const media = profile?.media ?? [];
            expect(media.map((m) => m.type)).toEqual([
                'tweet',
                'article',
                'youtube',
                'photo',
            ]);
            expect(media[0]).toMatchObject({ source: '@SpringfieldPD' });
            expect(media[1]).toMatchObject({ source: 'news.example' });
            expect(media[2]).toMatchObject({ videoId: 'dQw4w9WgXcQ' });
        });

        it('needs a license, credit and alt text on a photo', () => {
            const errors = errorsFor({
                media: [
                    { ...photo, license: 'cc-by-nc-4.0', credit: '', alt: '' },
                ],
            }).join('\n');
            expect(errors).toMatch(/license "cc-by-nc-4.0"/);
            expect(errors).toMatch(/credit is empty/);
            expect(errors).toMatch(/alt is empty/);
        });

        it('needs the license deed for Creative Commons, not public domain', () => {
            expect(
                errorsFor({ media: [{ ...photo, licenseUrl: '' }] }).join()
            ).toMatch(/licenseUrl is required/);
            expect(
                errorsFor({
                    media: [
                        { ...photo, license: 'public-domain', licenseUrl: '' },
                    ],
                })
            ).toEqual([]);
        });

        it('checks the photo file when the files can be seen', () => {
            const sized = (size?: number) =>
                validateProfile(
                    { ...base(), media: [photo] },
                    { mediaFileSize: () => size }
                ).errors.join();
            expect(sized(undefined)).toMatch(/doesn't exist/);
            expect(sized(MAX_PHOTO_BYTES + 1)).toMatch(/resize/);
            expect(sized(1000)).toBe('');
        });

        it('refuses the same link twice and fields that belong to another kind', () => {
            const article = {
                type: 'article',
                url: 'https://a.example',
                title: 'A',
                date: '2020-01-01',
            };
            expect(errorsFor({ media: [article, article] }).join()).toMatch(
                /listed twice/
            );
            expect(
                errorsFor({ media: [{ ...article, file: 'x.jpg' }] }).join()
            ).toMatch(/file is only for photos/);
        });

        it("doesn't count media as a source", () => {
            expect(
                errorsFor({
                    sources: [],
                    media: [
                        {
                            type: 'article',
                            url: 'https://a.example',
                            title: 'A',
                            date: '2020-01-01',
                        },
                    ],
                }).join()
            ).toMatch(/every profile needs a source/);
        });
    });

    it('returns no profile when anything is wrong', () => {
        const result = validateProfile({ ...base(), position: '' });
        expect(result.profile).toBeNull();
        expect(validateProfile('nope').errors).toEqual([
            'a profile must be an object',
        ]);
    });

    it('keeps its output valid (validating twice changes nothing)', () => {
        const once = validateProfile(base()).profile as ProfileRecord;
        expect(validateProfile(once).profile).toEqual(once);
    });
});

describe('helpers', () => {
    it('knows real dates', () => {
        expect(isRealDate('2024-02-29')).toBe(true);
        expect(isRealDate('2023-02-29')).toBe(false);
        expect(isRealDate('2023-2-1')).toBe(false);
    });

    it('reads YouTube ids', () => {
        expect(youTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
            'dQw4w9WgXcQ'
        );
        expect(youTubeId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    });
});

describe('recordLineParts', () => {
    type Line = Parameters<typeof recordLineParts>[0];
    const ev = (type: string, date = '2024-01-01') =>
        ({ type, date }) as NonNullable<Line['events']>[number];
    const line = (p: Partial<Line>) =>
        recordLineParts({ role: 'police', ...p } as Line);

    it('shows nothing when the data is simply empty', () => {
        expect(line({})).toEqual([]);
        expect(
            line({
                employment: { employed: 'unknown' },
                events: [ev('incident'), ev('other')],
            } as Partial<Line>)
        ).toEqual([]);
    });

    it('says NO_RECORD_LABEL only when a source says there is no case', () => {
        expect(NO_RECORD_LABEL).toBe('No charges or lawsuits');
        const none = {
            value: 'none',
            date: '2024-01-01',
            url: 'https://example.com',
        };
        expect(
            line({
                caseStatus: none,
                employment: { employed: 'unknown' },
                events: [ev('incident')],
            } as Partial<Line>)
        ).toEqual([NO_RECORD_LABEL]);
        // Not with a closed investigation, or anything else to show.
        expect(
            line({
                caseStatus: none,
                events: [
                    ev('investigation', '2024-01-01'),
                    ev('fired', '2024-06-01'),
                ],
            } as Partial<Line>)
        ).toEqual([]);
        expect(
            line({ caseStatus: none, events: [ev('lawsuit')] } as Partial<Line>)
        ).toEqual(['Lawsuit']);
    });

    it('shows a lawsuit, and counts several', () => {
        expect(line({ events: [ev('lawsuit')] })).toEqual(['Lawsuit']);
        expect(line({ events: [ev('lawsuit'), ev('lawsuit')] })).toEqual([
            '2 lawsuits',
        ]);
    });

    it('says Settled instead of Lawsuit when there is a settlement', () => {
        expect(line({ events: [ev('lawsuit'), ev('settlement')] })).toEqual([
            'Settled',
        ]);
        expect(line({ events: [ev('settlement')] })).toEqual(['Settled']);
    });

    it('shows an open investigation, and drops it once a later outcome closes it', () => {
        expect(line({ events: [ev('investigation')] })).toEqual([
            'Investigated',
        ]);
        expect(
            line({
                events: [
                    ev('investigation', '2024-01-01'),
                    ev('cleared', '2024-06-01'),
                ],
            })
        ).toEqual(['Cleared']);
        // An outcome from before the investigation doesn't close it.
        expect(
            line({
                events: [
                    ev('charged', '2023-01-01'),
                    ev('investigation', '2024-01-01'),
                ],
            })
        ).toEqual(['Charged', 'Investigated']);
    });

    it('orders case status, investigation, lawsuit, then employment', () => {
        expect(
            line({
                caseStatus: {
                    value: 'convicted',
                    date: '2024-01-01',
                    url: 'https://example.com',
                },
                employment: {
                    employed: 'no',
                    separation: 'fired',
                    date: '2024-01-01',
                    url: 'https://example.com',
                },
                events: [
                    ev('lawsuit'),
                    ev('investigation', '2025-01-01'),
                    ev('convicted', '2024-01-01'),
                ],
            } as Partial<Line>)
        ).toEqual(['Convicted', 'Investigated', 'Lawsuit', 'Fired']);
    });

    it('uses the latest case event when there is no case status', () => {
        expect(
            line({
                events: [
                    ev('charged', '2016-01-01'),
                    ev('acquitted', '2017-05-17'),
                    ev('rehired', '2017-08-10'),
                ],
            })
        ).toEqual(['Acquitted']);
        // A case status, when set, wins over the events.
        expect(
            line({
                caseStatus: {
                    value: 'convicted',
                    date: '2024-01-01',
                    url: 'https://example.com',
                },
                events: [ev('charged', '2025-01-01')],
            } as Partial<Line>)
        ).toEqual(['Convicted']);
    });

    it('does not repeat what the case status already says', () => {
        expect(
            line({
                caseStatus: {
                    value: 'under-investigation',
                    date: '2024-01-01',
                    url: 'https://example.com',
                },
                events: [ev('investigation'), ev('lawsuit')],
            } as Partial<Line>)
        ).toEqual(['Under investigation', 'Lawsuit']);
        expect(
            line({
                caseStatus: {
                    value: 'settled',
                    date: '2024-01-01',
                    url: 'https://example.com',
                },
                events: [ev('lawsuit'), ev('settlement')],
            } as Partial<Line>)
        ).toEqual(['Settled']);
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
