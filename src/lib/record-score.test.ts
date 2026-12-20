import { describe, expect, it } from 'vitest';

import { fixtureProfiles } from '@/test/fixtures';
import type {
    EventKind,
    Harm,
    ProfileRecord,
    TimelineEvent,
} from './profile-data';
import {
    HARM_POINTS,
    MAX_SCORE,
    SHOW_RECORD_SCORE_PUBLICLY,
    recordScore,
    settlementPoints,
    topReasons,
} from './record-score';

type Scored = Pick<ProfileRecord, 'events' | 'employment' | 'caseStatus'>;

let n = 0;
const ev = (
    type: TimelineEvent['type'],
    date: string,
    extra: Partial<TimelineEvent> = {}
): TimelineEvent => ({
    date,
    type,
    description: `${type} event`,
    url: `https://news.example/${type}-${date}-${n++}`,
    ...extra,
});

const killing = ev('incident', '2020-01-01', {
    harm: 'death',
    kind: 'violence',
});

const record = (
    events: TimelineEvent[],
    over: Partial<Scored> = {}
): Scored => ({
    events,
    employment: { employed: 'unknown' },
    ...over,
});

const score = (r: Scored) => recordScore(r).score;

describe('recordScore', () => {
    it('is off on the public site', () => {
        expect(SHOW_RECORD_SCORE_PUBLICLY).toBe(false);
    });

    it('scores a conviction for a killing near the top', () => {
        const s = recordScore(
            record([
                killing,
                ev('charged', '2020-02-01'),
                ev('convicted', '2021-01-01'),
            ])
        );
        expect(s.score).toBe(70);
        expect(s.items.map((i) => [i.points, i.reason])).toEqual([
            [40, 'Conduct (harm: Death, kind: Violence)'],
            [30, 'Outcome: convicted'],
        ]);
        // Each line cites its event's source.
        expect(s.items[0].url).toBe(killing.url);
    });

    it('halves the conduct and gives no outcome points when charges were dropped', () => {
        const dropped = recordScore(
            record([
                killing,
                ev('charged', '2020-02-01'),
                ev('charges-dropped', '2021-01-01'),
            ])
        );
        expect(dropped.score).toBe(20);
        expect(dropped.items.map((i) => i.reason)).toEqual([
            'Conduct (harm: Death, kind: Violence), halved because the case ended without a conviction',
            'Case ended without a conviction: no outcome points',
        ]);
        // An acquittal, a clearing or a case status saying so does the same.
        expect(score(record([killing, ev('acquitted', '2021-01-01')]))).toBe(
            20
        );
        expect(score(record([killing, ev('cleared', '2021-01-01')]))).toBe(20);
        expect(
            score(
                record([killing], {
                    caseStatus: {
                        value: 'acquitted',
                        date: '2021-01-01',
                        url: 'https://a.example',
                    },
                })
            )
        ).toBe(20);
    });

    it('keeps a conviction even when other counts were acquitted or it was pardoned', () => {
        expect(
            score(
                record([
                    killing,
                    ev('convicted', '2021-01-01'),
                    ev('acquitted', '2021-06-01'),
                    ev('pardoned', '2025-01-01'),
                ])
            )
        ).toBe(70);
    });

    it('gives a settlement only its civil points', () => {
        const s = recordScore(
            record([ev('settlement', '2020-01-01', { amount: 500_000 })])
        );
        expect(s.score).toBe(6);
        expect(s.items[0].reason).toBe(
            'Civil: settlement or judgment of $500,000'
        );
        // A lawsuit alone adds nothing.
        expect(score(record([ev('lawsuit', '2020-01-01')]))).toBe(0);
    });

    it('scales settlements by amount and caps them', () => {
        expect(
            [undefined, 50_000, 100_000, 1_000_000, 5_000_000].map(
                settlementPoints
            )
        ).toEqual([3, 3, 6, 10, 15]);
        expect(
            score(
                record([
                    ev('settlement', '2020-01-01', { amount: 5_000_000 }),
                    ev('settlement', '2021-01-01', { amount: 5_000_000 }),
                ])
            )
        ).toBe(15);
    });

    it('counts a firing or decertification once, and not a resignation', () => {
        const fired = ev('fired', '2020-03-01');
        expect(score(record([fired]))).toBe(10);
        expect(
            score(
                record([fired], {
                    employment: {
                        employed: 'no',
                        separation: 'fired',
                        url: 'https://a.example',
                    },
                })
            )
        ).toBe(10);
        expect(
            score(
                record([], {
                    employment: {
                        employed: 'no',
                        separation: 'decertified',
                        url: 'https://a.example',
                    },
                })
            )
        ).toBe(12);
        expect(
            score(
                record([], {
                    employment: {
                        employed: 'no',
                        separation: 'resigned',
                        url: 'https://a.example',
                    },
                })
            )
        ).toBe(0);
    });

    it('adds repeat incidents, up to 15', () => {
        const hit = (date: string) =>
            ev('incident', date, { harm: 'injury', kind: 'violence' });
        expect(score(record([hit('2020-01-01')]))).toBe(22);
        expect(score(record([hit('2020-01-01'), hit('2021-01-01')]))).toBe(27);
        expect(
            score(
                record(
                    ['2020', '2021', '2022', '2023', '2024', '2025'].map((y) =>
                        hit(`${y}-01-01`)
                    )
                )
            )
        ).toBe(37);
    });

    it('caps at 100', () => {
        const s = recordScore(
            record(
                [
                    killing,
                    ev('incident', '2020-06-01', { harm: 'death' }),
                    ev('incident', '2020-07-01', { harm: 'death' }),
                    ev('incident', '2020-08-01', { harm: 'death' }),
                    ev('convicted', '2021-01-01'),
                    ev('settlement', '2022-01-01', { amount: 9_000_000 }),
                ],
                {
                    employment: {
                        employed: 'no',
                        separation: 'decertified',
                        url: 'https://a.example',
                    },
                }
            )
        );
        expect(s.raw).toBe(112);
        expect(s.score).toBe(MAX_SCORE);
    });

    it('never goes down with more harm, a stronger outcome, a firing or a bigger settlement', () => {
        const harms = Object.keys(HARM_POINTS).reverse() as Harm[]; // none … death
        const kinds: (EventKind | undefined)[] = [
            undefined,
            'other',
            'dishonesty',
            'abuse-of-power',
        ];
        const outcomes: TimelineEvent['type'][][] = [
            [],
            ['investigation'],
            ['charged'],
            ['pleaded-guilty'],
            ['convicted'],
        ];
        const separations = [undefined, 'fired', 'decertified'] as const;
        const amounts = [undefined, 0, 200_000, 2_000_000, 6_000_000];
        const at = (h: number, k: number, o: number, s: number, a: number) =>
            score(
                record(
                    [
                        ev('incident', '2020-01-01', {
                            harm: harms[h],
                            kind: kinds[k],
                        }),
                        ...outcomes[o].map((t) => ev(t, '2021-01-01')),
                        ...(a > 0
                            ? [
                                  ev('settlement', '2022-01-01', {
                                      amount: amounts[a],
                                  }),
                              ]
                            : []),
                    ],
                    {
                        employment: separations[s]
                            ? {
                                  employed: 'no',
                                  separation: separations[s],
                                  url: 'https://a.example',
                              }
                            : { employed: 'unknown' },
                    }
                )
            );
        for (let h = 0; h < harms.length; h++)
            for (let k = 0; k < kinds.length; k++)
                for (let o = 0; o < outcomes.length; o++)
                    for (let s = 0; s < separations.length; s++)
                        for (let a = 0; a < amounts.length; a++) {
                            const here = at(h, k, o, s, a);
                            if (h + 1 < harms.length)
                                expect(
                                    at(h + 1, k, o, s, a)
                                ).toBeGreaterThanOrEqual(here);
                            if (k + 1 < kinds.length)
                                expect(
                                    at(h, k + 1, o, s, a)
                                ).toBeGreaterThanOrEqual(here);
                            if (o + 1 < outcomes.length)
                                expect(
                                    at(h, k, o + 1, s, a)
                                ).toBeGreaterThanOrEqual(here);
                            if (s + 1 < separations.length)
                                expect(
                                    at(h, k, o, s + 1, a)
                                ).toBeGreaterThanOrEqual(here);
                            if (a + 1 < amounts.length)
                                expect(
                                    at(h, k, o, s, a + 1)
                                ).toBeGreaterThanOrEqual(here);
                        }
    });

    it('counts untagged incidents, and scores nothing for them', () => {
        const s = recordScore(record([ev('incident', '2020-01-01')]));
        expect(s).toMatchObject({ score: 0, untagged: 1, items: [] });
    });

    it('scores every stored profile from 0 to 100 with a reason per line', () => {
        for (const p of fixtureProfiles()) {
            const s = recordScore(p);
            expect(s.score, p.id).toBeGreaterThanOrEqual(0);
            expect(s.score, p.id).toBeLessThanOrEqual(100);
            for (const i of s.items) expect(i.reason, p.id).toBeTruthy();
        }
    });

    it('lists the top reasons', () => {
        expect(
            topReasons(
                recordScore(record([killing, ev('convicted', '2021-01-01')]))
            )
        ).toEqual([
            'Conduct (harm: Death, kind: Violence) +40',
            'Outcome: convicted +30',
        ]);
    });
});
