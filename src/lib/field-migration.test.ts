import { describe, expect, it } from 'vitest';

import { target } from '@/test/firestore';
import {
    classifyEvent,
    planFieldMigration,
    planMarkdown,
    proposeTags,
} from './field-migration';
import { documentName, fromFields, toFields } from './firestore-rest';
import { mapLegacy, mapTitle, withDerivedFields } from './legacy-fields';
import type { TimelineEvent } from './profile-data';

const ev = (
    type: TimelineEvent['type'],
    date: string,
    description = `${type}.`
): TimelineEvent => ({
    date,
    type,
    description,
    url: `https://news.example/${type}-${date}`,
});

describe('mapTitle', () => {
    it.each([
        ['Former Police Officer', 'Officer', true],
        ['Police Officer', 'Officer', false],
        ['Former Sheriff’s Corporal'.replace('’', "'"), 'Corporal', true],
        [
            "Former Sangamon County Sheriff's Deputy (died in prison August 2026)",
            'Deputy',
            true,
        ],
        ['State Trooper', 'Trooper', false],
        ['Police Sergeant', 'Sergeant', false],
        [
            'Detective, Metropolitan Nashville Police Department',
            'Detective',
            false,
        ],
        ['Governor of Ohio', 'Governor', false],
        ['Former U.S. Senator from New Jersey', 'U.S. Senator', true],
        ['Manhattan District Attorney', 'District Attorney', false],
        ['Attorney General of New York', 'Attorney General', false],
        ['Former U.S. Attorney General', 'U.S. Attorney General', true],
        [
            'U.S. District Judge, Southern District of Florida',
            'U.S. District Judge',
            false,
        ],
        ['Judge, 215th District Court (Harris County)', 'Judge', false],
        ['President of the United States', 'President', false],
        ['Former Mayor of New York City', 'Mayor', true],
    ])('%s → %s', (title, position, former) => {
        const m = mapTitle(title);
        expect(m.problem).toBe('');
        expect(m.position).toBe(position);
        expect(m.former).toBe(former);
    });

    it('reads Retired, and reports text it drops', () => {
        expect(
            mapTitle(
                'Retired Justice, New York State Supreme Court (New York County)'
            )
        ).toMatchObject({
            position: 'Justice',
            retired: true,
            dropped: 'New York County',
        });
    });

    it('doesn’t guess two offices or an unknown one', () => {
        expect(
            mapTitle(
                'Senior Advisor to the Deputy Secretary of State; former U.S. Secretary of Homeland Security'
            ).problem
        ).toMatch(/two offices/);
        expect(
            mapTitle('Speaker of the U.S. House of Representatives').problem
        ).toMatch(/no known rank/);
        expect(mapTitle('Dogcatcher').position).toBe('');
        expect(mapTitle('').problem).toBe('no title');
    });
});

describe('mapLegacy', () => {
    it('maps a former officer who was fired from the fired event, and the conviction to the case', () => {
        const fired = ev('fired', '2020-05-26');
        const m = mapLegacy({
            role: 'police',
            title: 'Former Police Officer',
            status: {
                value: 'convicted',
                date: '2022-02-24',
                url: 'https://a.example/c',
            },
            events: [
                ev('incident', '2020-05-25'),
                fired,
                ev('convicted', '2022-02-24'),
            ],
        });
        expect(m).toMatchObject({
            position: 'Officer',
            employment: {
                employed: 'no',
                separation: 'fired',
                date: fired.date,
                url: fired.url,
            },
            caseStatus: {
                value: 'convicted',
                date: '2022-02-24',
                url: 'https://a.example/c',
            },
            blocking: [],
            review: [],
        });
    });

    it('maps an employment status with its date and link', () => {
        expect(
            mapLegacy({
                role: 'police',
                title: 'Former Police Officer',
                status: {
                    value: 'resigned',
                    date: '2019-01-01',
                    url: 'https://a.example/r',
                },
                events: [],
            }).employment
        ).toEqual({
            employed: 'no',
            separation: 'resigned',
            date: '2019-01-01',
            url: 'https://a.example/r',
        });
    });

    it('maps a sitting judge and a governor', () => {
        const status = {
            value: 'active',
            date: '2026-12-04',
            url: 'https://a.example/a',
        };
        expect(
            mapLegacy({
                role: 'judges',
                title: 'U.S. District Judge, Southern District of Florida',
                status,
                events: [],
            })
        ).toMatchObject({
            position: 'U.S. District Judge',
            employment: {
                employed: 'yes',
                date: '2026-12-04',
                url: 'https://a.example/a',
            },
            blocking: [],
        });
        const governor = mapLegacy({
            role: 'politicians',
            title: 'Governor of Texas',
            status,
            events: [],
        });
        expect(governor.position).toBe('Governor');
        expect(governor.caseStatus).toBeUndefined();
    });

    it('maps a retired justice from the retired status', () => {
        expect(
            mapLegacy({
                role: 'judges',
                title: 'Retired Justice, New York State Supreme Court',
                status: {
                    value: 'retired',
                    date: '2025-12-31',
                    url: 'https://a.example/r',
                },
                events: [],
            }).employment
        ).toMatchObject({ employed: 'no', separation: 'retired' });
    });

    it('leaves the unknown unknown, and lists what it can’t map', () => {
        // "Police Officer" with no status isn't a source that they still work there.
        expect(
            mapLegacy({ role: 'police', title: 'Police Officer', events: [] })
                .employment
        ).toEqual({
            employed: 'unknown',
        });
        // Rehired after leaving: a person has to look.
        const rehired = mapLegacy({
            role: 'police',
            title: 'Former Police Officer',
            events: [ev('fired', '2017-01-01'), ev('rehired', '2017-08-01')],
        });
        expect(rehired.employment).toEqual({ employed: 'unknown' });
        expect(rehired.review.join()).toMatch(/rehired after fired/);
        // Former, but active: a conflict.
        const conflict = mapLegacy({
            role: 'police',
            title: 'Former Police Officer',
            status: {
                value: 'active',
                date: '2020-01-01',
                url: 'https://a.example',
            },
            events: [],
        });
        expect(conflict.employment).toEqual({ employed: 'unknown' });
        expect(conflict.review.join()).toMatch(/Former/);
        // No known office: blocking.
        expect(
            mapLegacy({
                role: 'politicians',
                title: 'Senior Advisor; former Secretary',
                events: [],
            }).blocking
        ).toHaveLength(1);
    });
});

describe('withDerivedFields (TEMPORARY)', () => {
    it('derives the new fields from the old and drops the old', () => {
        const r: Record<string, unknown> = {
            role: 'police',
            title: 'Former Police Officer',
            status: {
                value: 'fired',
                date: '2020-01-01',
                url: 'https://a.example/f',
            },
            events: [],
        };
        withDerivedFields(r);
        expect(r).toEqual({
            role: 'police',
            position: 'Officer',
            employment: {
                employed: 'no',
                separation: 'fired',
                date: '2020-01-01',
                url: 'https://a.example/f',
            },
            events: [],
        });
    });

    it('keeps the title’s text when it can’t map it, and leaves new documents alone', () => {
        const odd: Record<string, unknown> = {
            role: 'politicians',
            title: 'Former Dogcatcher',
            events: [],
        };
        withDerivedFields(odd);
        expect(odd.position).toBe('Dogcatcher');
        const current: Record<string, unknown> = {
            role: 'police',
            position: 'Sergeant',
            employment: { employed: 'yes' },
            events: [],
        };
        withDerivedFields(current);
        expect(current).toEqual({
            role: 'police',
            position: 'Sergeant',
            employment: { employed: 'yes' },
            events: [],
        });
    });
});

describe('harm and kind proposals', () => {
    it.each([
        [
            'Dean fatally shot Atatiana Jefferson inside her home.',
            'death',
            'violence',
        ],
        ['Sheskey shot Jacob Blake in the back.', 'serious-injury', 'violence'],
        [
            'Hopp arrested a woman who was injured during the arrest.',
            'injury',
            'violence',
        ],
        [
            'Payne arrested a nurse; Payne had no warrant.',
            'none',
            'abuse-of-power',
        ],
        [
            'A jury found him guilty of falsifying business records.',
            'none',
            'dishonesty',
        ],
        ['He was indicted for bribery.', 'none', 'corruption'],
        [
            'She was booked on two counts of aggravated animal cruelty after kicking her dog.',
            'animal-cruelty',
            'other',
        ],
    ])('%s', (description, harm, kind) => {
        expect(classifyEvent(description)).toMatchObject({ harm, kind });
    });

    it('ignores what they were acquitted of', () => {
        expect(
            classifyEvent(
                'A jury convicted Haley of a civil-rights violation causing bodily injury, and acquitted him of a civil-rights violation causing death.'
            )
        ).toMatchObject({ harm: 'injury' });
        expect(
            classifyEvent('Haste pleaded not guilty to manslaughter charges.')
        ).toMatchObject({ harm: 'death' });
    });

    it('doesn’t guess unclear or mixed descriptions, or one about stopping an attacker', () => {
        expect(classifyEvent('He issued a parking ticket.')).toHaveProperty(
            'problem'
        );
        expect(
            classifyEvent('Indicted on wire fraud and false statements.')
        ).toHaveProperty('problem');
        expect(
            classifyEvent(
                'One of two officers who stopped and killed the attacker at the school.'
            )
        ).toMatchObject({ problem: expect.stringMatching(/attacker/) });
    });

    it('tags each incident, or else the first charge, and uses a worse harm from a verdict', () => {
        const events = [
            ev('incident', '2019-05-31', 'Nelson shot Jesse Sarey twice.'),
            ev(
                'convicted',
                '2024-06-27',
                'A jury convicted Nelson of second-degree murder.'
            ),
        ];
        const { proposals } = proposeTags(events);
        expect(proposals).toHaveLength(1);
        expect(proposals[0]).toMatchObject({
            index: 0,
            harm: 'death',
            kind: 'violence',
        });
        expect(proposals[0].why).toMatch(/convicted event/);

        const noIncident = proposeTags([
            ev('indicted', '2023-09-22', 'A bribery indictment.'),
            ev(
                'convicted',
                '2024-07-16',
                'Convicted of bribery and obstruction of justice.'
            ),
        ]);
        expect(noIncident.proposals.map((p) => p.index)).toEqual([0]);
    });
});

describe('planFieldMigration', () => {
    const doc = (id: string, fields: Record<string, unknown>) => ({
        name: documentName(target, `profiles/${id}`),
        fields: toFields({
            id,
            name: 'Jane Roe',
            department: 'Springfield Police Department',
            departmentUrl: '',
            state: 'IL',
            city: '',
            district: '',
            districtUrl: '',
            keywords: [],
            details: [],
            added: '2020-01-01',
            image: '',
            sources: [
                {
                    url: 'https://news.example/s',
                    title: 'S',
                    date: '2020-01-01',
                },
            ],
            media: [],
            publishStatus: 'published',
            ...fields,
        }),
        updateTime: '2026-12-20T00:00:00.000000Z',
    });

    const fired = {
        role: 'police',
        title: 'Former Police Officer',
        status: {
            value: 'convicted',
            date: '2022-01-01',
            url: 'https://news.example/c',
        },
        events: [
            ev('incident', '2020-01-01', 'She fatally shot a man.'),
            ev('fired', '2020-02-01'),
            ev('convicted', '2022-01-01', 'Convicted of murder.'),
        ],
    };

    it('writes only the new fields, deletes the old ones, and keeps edits made since', () => {
        const plan = planFieldMigration(target, [doc('jane-roe', fired)]);
        expect(plan.writes).toHaveLength(1);
        const w = plan.writes[0];
        if (!('update' in w)) throw new Error('expected an update');
        expect(w.updateMask?.fieldPaths.sort()).toEqual(
            [
                'caseStatus',
                'employment',
                'events',
                'position',
                'status',
                'title',
            ].sort()
        );
        expect(w.currentDocument).toEqual({
            updateTime: '2026-12-20T00:00:00.000000Z',
        });
        const f = fromFields(w.update.fields);
        expect(f).toMatchObject({
            position: 'Officer',
            employment: { employed: 'no', separation: 'fired' },
            caseStatus: { value: 'convicted' },
        });
        expect(f.title).toBeUndefined();
        expect((f.events as TimelineEvent[])[0]).toMatchObject({
            harm: 'death',
            kind: 'violence',
        });
        // One killing, established (fired, convicted): 60. Proof adds nothing.
        expect(plan.rows[0].score?.score).toBe(60);
        // Nothing else (publishStatus, sources…) is in the write.
        expect(Object.keys(f).sort()).toEqual([
            'caseStatus',
            'employment',
            'events',
            'position',
        ]);
    });

    it('does nothing the second time', () => {
        const first = planFieldMigration(target, [doc('jane-roe', fired)]);
        const w = first.writes[0];
        if (!('update' in w)) throw new Error('expected an update');
        const migrated = doc('jane-roe', {
            ...fired,
            ...fromFields(w.update.fields),
        });
        const after = fromFields(migrated.fields);
        delete after.title;
        delete after.status;
        const again = planFieldMigration(target, [
            { ...migrated, fields: toFields(after) },
        ]);
        expect(again.writes).toEqual([]);
        expect(again.rows[0].done).toBe(true);
    });

    it('doesn’t write a profile it can’t map, and says why', () => {
        const plan = planFieldMigration(target, [
            doc('kristi-noem-x', {
                role: 'politicians',
                title: 'Senior Advisor to the Deputy Secretary of State; former U.S. Secretary of Homeland Security',
                events: [],
            }),
            doc('jane-roe', fired),
        ]);
        expect(plan.writes).toHaveLength(1);
        expect(plan.rows[0].blocking.join()).toMatch(/two offices/);
        const md = planMarkdown(plan, 'test', 'now');
        expect(md).toMatch(/Not written, need a fix first: 1/);
        expect(md).toMatch(
            /\| jane-roe \| Former Police Officer \| convicted \(2022-01-01\) \| Officer \|/
        );
        expect(md).toMatch(/NOT WRITTEN: position: two offices/);
    });
});
