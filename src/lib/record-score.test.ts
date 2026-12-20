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
    scoreBand,
    scoreColor,
    scoreText,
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
        expect(s.confirmation).toBe('alleged');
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
        expect(s.items.map((i) => [i.date, i.points, i.proof])).toEqual([
            ['2019-01-01', 45, ['fired']],
            ['2018-01-01', 30, []],
        ]);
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
            'None',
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

    it('goes from grey through yellow to red', () => {
        const parts = (n: number) =>
            scoreColor(n)
                .match(/^oklch\(0\.7 ([\d.]+) (\d+)\)$/)!
                .slice(1)
                .map(Number);
        expect(parts(0)).toEqual([0, 95]); // no chroma: grey
        expect(parts(50)).toEqual([0.17, 95]); // yellow
        expect(parts(100)).toEqual([0.17, 29]); // red
        expect(scoreColor(50, 0.15)).toBe('oklch(0.7 0.170 95 / 0.15)');
        for (let n = 0; n < 100; n++) {
            const [c, h] = parts(n);
            const [c2, h2] = parts(n + 1);
            expect(c2).toBeGreaterThanOrEqual(c);
            expect(h2).toBeLessThanOrEqual(h);
        }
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
