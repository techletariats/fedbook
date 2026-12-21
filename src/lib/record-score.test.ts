import { describe, expect, it } from 'vitest';

import { fixtureProfiles } from '@/test/fixtures';
import type { Harm, ProfileRecord, TimelineEvent } from './profile-data';
import { validateProfile } from './profile-data';
import {
    HARM_POINTS,
    KIND_POINTS,
    MAX_SCORE,
    SCORE_LABEL,
    SHOW_RECORD_SCORE_PUBLICLY,
    recordScore,
    COMMENDED_LABEL,
    commendationCount,
    hasCommendation,
    honorsText,
    scoreBarText,
    scoreBand,
    scoreWord,
    scoreColor,
    scoreText,
    scoreTone,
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
    it('is on on the public site (Jade, 2026-12-20)', () => {
        expect(SHOW_RECORD_SCORE_PUBLICLY).toBe(true);
    });

    it('scores one convicted killing 60, with the conviction as proof only', () => {
        const s = recordScore(
            record([
                killing,
                ev('charged', '2020-02-01'),
                ev('convicted', '2021-01-01'),
                ev('sentenced', '2021-03-01'),
            ])
        );
        expect(s.score).toBe(60);
        expect(s.items).toHaveLength(1);
        expect(s.items[0]).toMatchObject({
            points: 60,
            fullPoints: 60,
            reason: 'Harm: Death',
            confirmation: 'established',
            proof: ['charged', 'convicted', 'sentenced'],
            url: killing.url,
            date: '2020-01-01',
        });
    });

    it('scores one killing never charged 60, the same as a convicted one', () => {
        expect(score(record([killing]))).toBe(60);
        // A sourced statement that there's no case changes nothing.
        expect(
            score(
                record([killing], {
                    caseStatus: {
                        value: 'none',
                        date: '2021-01-01',
                        url: 'https://a.example',
                    },
                })
            )
        ).toBe(60);
    });

    it('halves a killing that is only charged so far', () => {
        const s = recordScore(record([killing, ev('charged', '2020-02-01')]));
        expect(s.score).toBe(30);
        expect(s.items[0]).toMatchObject({
            points: 30,
            fullPoints: 60,
            reason: 'Harm: Death, alleged (half weight): 60 → 30',
            proof: ['charged'],
        });
        // Indicted, under investigation, a mistrial or a case status saying so: the same.
        for (const t of ['indicted', 'investigation', 'mistrial'] as const)
            expect(score(record([killing, ev(t, '2020-02-01')])), t).toBe(30);
        expect(
            score(
                record([killing], {
                    caseStatus: {
                        value: 'under-investigation',
                        date: '2021-01-01',
                        url: 'https://a.example',
                    },
                })
            )
        ).toBe(30);
    });

    it('counts a charged incident in full once it is established another way', () => {
        // Fired, settled, decertified: any of them establishes it.
        expect(
            score(
                record([
                    killing,
                    ev('charged', '2020-02-01'),
                    ev('fired', '2020-03-01'),
                ])
            )
        ).toBe(60);
        expect(
            score(
                record([
                    killing,
                    ev('charged', '2020-02-01'),
                    ev('settlement', '2022-01-01', { amount: 1_000_000 }),
                ])
            )
        ).toBe(60);
        expect(
            score(
                record([killing, ev('charged', '2020-02-01')], {
                    employment: {
                        employed: 'no',
                        separation: 'decertified',
                        url: 'https://a.example',
                    },
                })
            )
        ).toBe(60);
    });

    it('counts an acquitted killing in full, labelled acquitted', () => {
        const s = recordScore(
            record([
                killing,
                ev('charged', '2020-02-01'),
                ev('acquitted', '2021-01-01'),
            ])
        );
        expect(s.score).toBe(60);
        expect(s.items[0].proof).toEqual(['charged', 'acquitted']);
        expect(
            score(
                record([
                    killing,
                    ev('charged', '2020-02-01'),
                    ev('charges-dropped', '2021-01-01'),
                ])
            )
        ).toBe(60);
        expect(
            recordScore(
                record([killing], {
                    caseStatus: {
                        value: 'acquitted',
                        date: '2021-01-01',
                        url: 'https://a.example',
                    },
                })
            ).items[0]
        ).toMatchObject({ points: 60, proof: ['acquitted'] });
    });

    it('adds up several incidents, one event each', () => {
        const s = recordScore(
            record([
                ev('incident', '2018-01-01', {
                    harm: 'injury',
                    kind: 'violence',
                }),
                ev('incident', '2019-01-01', { harm: 'serious-injury' }),
                ev('fired', '2019-06-01'),
            ])
        );
        expect(s.score).toBe(75);
        // The firing isn't linked to either incident, so it's on neither.
        expect(s.items.map((i) => [i.date, i.points, i.proof])).toEqual([
            ['2019-01-01', 45, []],
            ['2018-01-01', 30, []],
        ]);
        expect(s.unlinked).toBe(1);
    });

    describe('proof and confirmation per incident', () => {
        // Two unrelated matters: a 2016 shooting whose officer was charged and acquitted, and a
        // 2019 false arrest whose charges were dropped, plus a 2021 settlement and firing.
        const shooting = ev('incident', '2016-05-01', {
            harm: 'serious-injury',
            kind: 'violence',
        });
        const arrest = ev('incident', '2019-03-01', {
            harm: 'none',
            kind: 'abuse-of-power',
        });
        const outcomes = [
            ev('charged', '2016-06-01'),
            ev('acquitted', '2017-02-01'),
            ev('charged', '2019-04-01'),
            ev('charges-dropped', '2019-09-01'),
            ev('settlement', '2021-01-01', { amount: 250_000 }),
            ev('fired', '2021-02-01'),
        ];
        const proofs = (r: Scored) =>
            Object.fromEntries(
                recordScore(r).items.map((i) => [i.date, i.proof])
            );

        it('puts no unlinked outcome on any incident of a multi-incident profile', () => {
            const s = recordScore(record([shooting, arrest, ...outcomes]));
            expect(proofs(record([shooting, arrest, ...outcomes]))).toEqual({
                '2016-05-01': [],
                '2019-03-01': [],
            });
            expect(s.unlinked).toBe(outcomes.length);
            // Nothing pending is left unresolved, so both count in full, as before.
            expect(s.score).toBe(65);
            // Nor the case status or employment, which can't say which matter they're about.
            const t = recordScore(
                record([shooting, arrest], {
                    caseStatus: {
                        value: 'acquitted',
                        date: '2017-02-01',
                        url: 'https://a.example',
                    },
                    employment: {
                        employed: 'no',
                        separation: 'fired',
                        url: 'https://a.example',
                    },
                })
            );
            expect(t.items.every((i) => i.proof.length === 0)).toBe(true);
            expect(t.unlinked).toBe(2);
        });

        it('puts each linked outcome on its own incident only', () => {
            const linked = [
                { ...outcomes[0], incident: shooting.date },
                { ...outcomes[1], incident: shooting.date },
                { ...outcomes[2], incident: arrest.date },
                { ...outcomes[3], incident: arrest.date },
                { ...outcomes[4], incident: arrest.date },
                outcomes[5],
            ];
            const s = recordScore(record([shooting, arrest, ...linked]));
            expect(proofs(record([shooting, arrest, ...linked]))).toEqual({
                '2016-05-01': ['charged', 'acquitted'],
                '2019-03-01': [
                    'charged',
                    'charges dropped',
                    'settled $250,000',
                ],
            });
            expect(s.unlinked).toBe(1);
        });

        it('decides established or alleged per incident from its own outcomes', () => {
            // The 2019 arrest is only charged; the 2016 shooting ended in an acquittal.
            const s = recordScore(
                record([
                    shooting,
                    arrest,
                    { ...outcomes[0], incident: shooting.date },
                    { ...outcomes[1], incident: shooting.date },
                    { ...outcomes[2], incident: arrest.date },
                ])
            );
            expect(
                s.items.map((i) => [i.date, i.confirmation, i.points])
            ).toEqual([
                ['2016-05-01', 'established', 45],
                ['2019-03-01', 'alleged', 10],
            ]);
            // Another matter's conviction doesn't establish this one.
            const t = recordScore(
                record([
                    shooting,
                    arrest,
                    {
                        ...ev('convicted', '2017-01-01'),
                        incident: shooting.date,
                    },
                    { ...outcomes[2], incident: arrest.date },
                ])
            );
            expect(t.items.find((i) => i.date === arrest.date)).toMatchObject({
                confirmation: 'alleged',
                proof: ['charged'],
            });
        });

        it('keeps the override first', () => {
            const s = recordScore(
                record([
                    shooting,
                    { ...arrest, confirmation: 'established' },
                    { ...outcomes[2], incident: arrest.date },
                ])
            );
            expect(s.items.find((i) => i.date === arrest.date)).toMatchObject({
                confirmation: 'established',
                overridden: true,
            });
        });

        it('never raises a score because a pending outcome is unlinked', () => {
            // Indicted on something, nothing resolved: both incidents stay alleged, as before.
            const s = recordScore(
                record([shooting, arrest, ev('indicted', '2020-01-01')])
            );
            expect(s.items.map((i) => i.confirmation)).toEqual([
                'alleged',
                'alleged',
            ]);
            expect(s.items.every((i) => i.proof.length === 0)).toBe(true);
            // An unlinked conviction can't establish an incident either.
            expect(
                recordScore(
                    record([
                        shooting,
                        arrest,
                        ev('indicted', '2020-01-01'),
                        ev('convicted', '2021-01-01'),
                        {
                            ...ev('charged', '2019-04-01'),
                            incident: arrest.date,
                        },
                    ])
                ).items.map((i) => [i.date, i.confirmation])
            ).toEqual([
                ['2016-05-01', 'established'],
                ['2019-03-01', 'alleged'],
            ]);
        });

        it('keeps every outcome on a single incident when nothing is linked', () => {
            const s = recordScore(
                record([shooting, ...outcomes], {
                    caseStatus: {
                        value: 'acquitted',
                        date: '2017-02-01',
                        url: 'https://a.example',
                    },
                })
            );
            expect(s.items[0].proof).toEqual([
                'charged',
                'acquitted',
                'charges dropped',
                'settled $250,000',
                'fired',
            ]);
            expect(s.unlinked).toBe(0);
        });

        it('uses only links once any outcome on a single-incident profile has one', () => {
            // A conviction that carries the act is the incident; an unrelated acquittal and
            // dropped case stay off it once the sentence is linked.
            const conviction = ev('convicted', '2024-05-01', {
                kind: 'dishonesty',
            });
            const s = recordScore(
                record([
                    ev('acquitted', '2020-02-01'),
                    conviction,
                    ev('charges-dropped', '2024-11-01'),
                    {
                        ...ev('sentenced', '2025-01-01'),
                        incident: conviction.date,
                    },
                ])
            );
            expect(s.items[0].proof).toEqual(['convicted', 'sentenced']);
            expect(s.unlinked).toBe(2);
        });
    });

    it('caps at 100', () => {
        const s = recordScore(
            record([killing, ev('incident', '2021-01-01', { harm: 'death' })])
        );
        expect(s.raw).toBe(120);
        expect(s.score).toBe(MAX_SCORE);
    });

    it('uses the larger of harm and kind, and violence alone adds nothing', () => {
        expect(KIND_POINTS.violence).toBe(0);
        expect(
            score(record([ev('incident', '2020-01-01', { kind: 'violence' })]))
        ).toBe(0);
        expect(
            score(
                record([
                    ev('incident', '2020-01-01', {
                        harm: 'none',
                        kind: 'abuse-of-power',
                    }),
                ])
            )
        ).toBe(20);
        expect(
            recordScore(
                record([
                    ev('incident', '2020-01-01', {
                        harm: 'threat',
                        kind: 'dishonesty',
                    }),
                ])
            ).items[0].reason
        ).toBe('Harm: Threat or intimidation');
        // Any event with a harm or kind is an incident too, and its own proof.
        expect(
            score(record([ev('other', '2020-01-01', { kind: 'corruption' })]))
        ).toBe(15);
        const s = recordScore(
            record([ev('convicted', '2020-01-01', { kind: 'corruption' })])
        );
        expect(s.items[0]).toMatchObject({
            points: 15,
            confirmation: 'established',
            proof: ['convicted'],
        });
    });

    it('scores animal cruelty like injury: 30 established, 15 alleged (Jade, 2026-12-21)', () => {
        expect(HARM_POINTS['animal-cruelty']).toBe(30);
        expect(HARM_POINTS['animal-cruelty']).toBe(HARM_POINTS.injury);
        const neglect = ev('incident', '2026-11-28', {
            harm: 'animal-cruelty',
            kind: 'other',
        });
        const established = recordScore(
            record([
                neglect,
                ev('convicted', '2027-03-01', { incident: '2026-11-28' }),
            ])
        );
        expect(established.score).toBe(30);
        expect(established.items[0]).toMatchObject({
            points: 30,
            confirmation: 'established',
            reason: 'Harm: Animal cruelty',
            proof: ['convicted'],
        });
        const alleged = recordScore(
            record([
                neglect,
                ev('charged', '2026-12-09', { incident: '2026-11-28' }),
            ])
        );
        expect(alleged.score).toBe(15);
        expect(alleged.items[0]).toMatchObject({
            points: 15,
            fullPoints: 30,
            confirmation: 'alleged',
        });
        // Charged and fired: the firing establishes it, as for any incident.
        expect(
            score(
                record([
                    neglect,
                    ev('charged', '2026-12-09', { incident: '2026-11-28' }),
                    ev('fired', '2026-12-09', { incident: '2026-11-28' }),
                ])
            )
        ).toBe(30);
        // Capped at 100 like everything else.
        expect(
            score(
                record(
                    [1, 2, 3, 4].map((i) =>
                        ev('incident', `202${i}-01-01`, {
                            harm: 'animal-cruelty',
                        })
                    )
                )
            )
        ).toBe(MAX_SCORE);
    });

    it('lets an incident’s confirmation override the profile’s default', () => {
        expect(
            score(
                record([
                    { ...killing, confirmation: 'established' },
                    ev('charged', '2020-02-01'),
                ])
            )
        ).toBe(60);
        const s = recordScore(
            record([
                { ...killing, confirmation: 'alleged' },
                ev('convicted', '2021-01-01'),
            ])
        );
        expect(s.score).toBe(30);
        expect(s.items[0]).toMatchObject({
            confirmation: 'alleged',
            overridden: true,
        });
    });

    it('adds nothing for settlements, firings, convictions or lawsuits alone', () => {
        expect(
            recordScore(
                record(
                    [
                        ev('settlement', '2020-01-01', { amount: 9_000_000 }),
                        ev('fired', '2020-03-01'),
                        ev('charged', '2020-04-01'),
                        ev('convicted', '2021-01-01'),
                        ev('sentenced', '2021-02-01'),
                        ev('lawsuit', '2021-03-01'),
                    ],
                    {
                        employment: {
                            employed: 'no',
                            separation: 'decertified',
                            url: 'https://a.example',
                        },
                        caseStatus: {
                            value: 'convicted',
                            date: '2021-01-01',
                            url: 'https://a.example',
                        },
                    }
                )
            )
        ).toMatchObject({ score: 0, items: [] });
    });

    it('labels settlements with their amount', () => {
        const s = recordScore(
            record([
                killing,
                ev('settlement', '2022-01-01', { amount: 6_000_000 }),
            ])
        );
        expect(s.items[0].proof).toEqual(['settled $6,000,000']);
    });

    it('never goes down with more harm or another incident, and only up with proof', () => {
        const harms = Object.keys(HARM_POINTS).reverse() as Harm[]; // none … death
        for (let h = 0; h + 1 < harms.length; h++) {
            const at = (i: number, extra: TimelineEvent[] = []) =>
                score(
                    record([
                        ev('incident', '2020-01-01', { harm: harms[i] }),
                        ...extra,
                    ])
                );
            expect(at(h + 1)).toBeGreaterThanOrEqual(at(h));
            expect(
                at(h, [ev('incident', '2021-01-01', { harm: 'threat' })])
            ).toBeGreaterThanOrEqual(at(h));
            // Pending → established never lowers it.
            expect(
                at(h, [
                    ev('charged', '2021-01-01'),
                    ev('convicted', '2022-01-01'),
                ])
            ).toBeGreaterThanOrEqual(at(h, [ev('charged', '2021-01-01')]));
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

    it('lists the top reasons with their proof', () => {
        expect(
            topReasons(
                recordScore(record([killing, ev('convicted', '2021-01-01')]))
            )
        ).toEqual(['Harm: Death +60 (convicted)']);
    });
});

describe('score label, band and color', () => {
    it('names the score in one place', () => {
        expect(SCORE_LABEL).toBe('Documented harm');
    });

    it('bands the number', () => {
        expect([0, 1, 29, 30, 59, 60, 79, 80, 100].map(scoreBand)).toEqual([
            'Neutral',
            'Low',
            'Low',
            'Moderate',
            'Moderate',
            'High',
            'High',
            'Severe',
            'Severe',
        ]);
        expect(scoreText(60)).toBe('High · 60');
    });

    it('has three flat colors by band: grey, yellow, red', () => {
        expect(
            [0, 1, 29, 30, 59, 60, 79, 80, 100].map((n) => scoreTone(n))
        ).toEqual([
            'neutral',
            'yellow',
            'yellow',
            'yellow',
            'yellow',
            'red',
            'red',
            'red',
            'red',
        ]);
        expect(scoreColor(0)).toBe('oklch(0.7 0 0)');
        expect(scoreColor(1)).toBe(scoreColor(59));
        expect(scoreColor(60)).toBe(scoreColor(100));
        expect(new Set([0, 1, 60].map((n) => scoreColor(n))).size).toBe(3);
        expect(scoreColor(30, 0.15)).toBe('oklch(0.87 0.17 100 / 0.15)');
    });

    it('turns green only at 0 with a commendation', () => {
        expect(scoreTone(0, true)).toBe('green');
        expect(scoreTone(0, false)).toBe('neutral');
        expect(scoreTone(15, true)).toBe('yellow');
        expect(scoreTone(60, true)).toBe('red');
        expect(scoreColor(0, 1, true)).toBe('oklch(0.72 0.17 150)');
        expect(scoreColor(0, 0.32, true)).toBe('oklch(0.72 0.17 150 / 0.32)');
        expect(scoreColor(30, 1, true)).toBe(scoreColor(30));
        expect(
            new Set(
                [
                    [0, false],
                    [0, true],
                    [1, false],
                    [60, false],
                ].map(([n, c]) => scoreColor(n as number, 1, c as boolean))
            ).size
        ).toBe(4);
    });

    it('says "Commended" instead of the band only at 0', () => {
        expect(COMMENDED_LABEL).toBe('Commended');
        expect(scoreWord(0)).toBe('Neutral');
        expect(scoreWord(0, true)).toBe('Commended');
        expect(scoreWord(30, true)).toBe('Moderate');
        expect(scoreWord(80, true)).toBe('Severe');
    });

    it('words the bar "Commended · N Honors" only at 0 with commendations', () => {
        expect(scoreBarText(0, 1)).toEqual({
            label: 'Commended',
            value: '1 Honor',
            aria: 'Commended · 1 Honor. No documented harm in the record.',
        });
        expect(scoreBarText(0, 3).value).toBe('3 Honors');
        expect(scoreBarText(0)).toEqual({
            label: 'Harm level',
            value: '0 Neutral',
            aria: 'Documented harm: Neutral, 0 out of 100',
        });
        expect(scoreBarText(30, 2)).toEqual({
            label: 'Harm level',
            value: '30 Moderate',
            aria: 'Documented harm: Moderate, 30 out of 100',
        });
        expect(honorsText(1)).toBe('1 Honor');
        expect(honorsText(2)).toBe('2 Honors');
    });
});

describe('commendations', () => {
    const commendation = {
        date: '2019-05-01',
        type: 'commendation',
        description: 'Received the department’s Medal of Valor.',
        url: 'https://example.com/medal',
    } as TimelineEvent;

    it('finds and counts commendation events', () => {
        expect(commendationCount({ events: [commendation, killing] })).toBe(1);
        expect(
            commendationCount({ events: [commendation, commendation] })
        ).toBe(2);
        expect(commendationCount({})).toBe(0);
        expect(hasCommendation({ events: [commendation] })).toBe(true);
        expect(hasCommendation({ events: [killing] })).toBe(false);
        expect(hasCommendation({})).toBe(false);
    });

    it('adds nothing to the score and is no proof', () => {
        const alone = recordScore(record([commendation]));
        expect(alone.score).toBe(0);
        expect(alone.items).toEqual([]);
        expect(alone.unlinked).toBe(0);
        const withKilling = recordScore(record([killing, commendation]));
        expect(withKilling.score).toBe(recordScore(record([killing])).score);
        expect(withKilling.items[0].proof).toEqual([]);
    });
});

describe('incident link checks', () => {
    const base = fixtureProfiles()[0];
    const withEvents = (events: object[]) =>
        validateProfile({ ...base, events });

    it('accepts an outcome linked to an incident by its date', () => {
        const r = withEvents([
            killing,
            { ...ev('fired', '2020-03-01'), incident: killing.date },
        ]);
        expect(r.errors).toEqual([]);
        expect(r.profile?.events[1].incident).toBe(killing.date);
        // An event that carries a harm or kind is an incident it can link to.
        expect(
            withEvents([
                ev('convicted', '2021-01-01', { kind: 'corruption' }),
                { ...ev('sentenced', '2021-03-01'), incident: '2021-01-01' },
            ]).errors
        ).toEqual([]);
    });

    it('refuses a link to no incident, an ambiguous date, or from an incident', () => {
        expect(
            withEvents([
                killing,
                { ...ev('fired', '2020-03-01'), incident: '2020-02-02' },
            ]).errors.join()
        ).toMatch(
            /events\[1\]: incident "2020-02-02" doesn't match any incident/
        );
        expect(
            withEvents([
                killing,
                { ...ev('fired', '2020-03-01'), incident: 'last one' },
            ]).errors.join()
        ).toMatch(/must be the linked incident's date/);
        expect(
            withEvents([
                killing,
                ev('incident', killing.date, { harm: 'injury' }),
                { ...ev('fired', '2020-03-01'), incident: killing.date },
            ]).errors.join()
        ).toMatch(/matches 2 incidents on that date/);
        expect(
            withEvents([
                killing,
                {
                    ...ev('incident', '2021-01-01', { harm: 'injury' }),
                    incident: killing.date,
                },
            ]).errors.join()
        ).toMatch(/incident is only for outcomes/);
    });
});

describe('confirmation override checks', () => {
    const base = fixtureProfiles()[0];
    const withEvent = (e: Record<string, unknown>) =>
        validateProfile({ ...base, events: [e] });

    it('accepts established or alleged on an incident', () => {
        const r = withEvent({ ...killing, confirmation: 'alleged' });
        expect(r.errors).toEqual([]);
        expect(r.profile?.events[0].confirmation).toBe('alleged');
    });

    it('refuses another value, or one on an event that isn’t an incident', () => {
        expect(
            withEvent({ ...killing, confirmation: 'maybe' }).errors.join()
        ).toMatch(/confirmation "maybe" must be one of: established, alleged/);
        expect(
            withEvent({
                ...ev('fired', '2020-01-01'),
                confirmation: 'alleged',
            }).errors.join()
        ).toMatch(/confirmation is only for incidents/);
    });
});
