import { describe, expect, it } from 'vitest';

import { fixtureProfiles } from '@/test/fixtures';
import type { ProfileRecord, TimelineEvent } from './profile-data';
import {
    describeDiff,
    diffList,
    diffProfile,
    hasChanges,
} from './profile-diff';

const thao = (): ProfileRecord =>
    fixtureProfiles().find((p) => p.id === 'tou-thao')!;

const event = (over: Partial<TimelineEvent> = {}): TimelineEvent => ({
    date: '2026-12-17',
    type: 'charged',
    description: 'Charged with a new offense.',
    url: 'https://news.example/charged',
    ...over,
});

const texts = (before: ProfileRecord, after: ProfileRecord) =>
    describeDiff(diffProfile(before, after)).map((l) => l.text);

describe('diffProfile', () => {
    it('finds nothing when nothing changed', () => {
        const p = thao();
        const diff = diffProfile(p, structuredClone(p));
        expect(hasChanges(diff)).toBe(false);
        expect(describeDiff(diff)).toEqual([]);
        expect(diff.events.every((e) => e.kind === undefined)).toBe(true);
        expect(diff.events).toHaveLength(p.events.length);
    });

    it('ignores the order of keys, which Firestore changes', () => {
        const p = thao();
        const reordered = JSON.parse(
            JSON.stringify(p, (_, v) =>
                v && typeof v === 'object' && !Array.isArray(v)
                    ? Object.fromEntries(Object.entries(v).reverse())
                    : v
            )
        );
        expect(hasChanges(diffProfile(p, reordered))).toBe(false);
    });

    it('marks added events in place, with their date and type', () => {
        const before = thao();
        const after = structuredClone(before);
        after.events.push(
            event(),
            event({
                date: '2026-12-18',
                type: 'other',
                url: 'https://news.example/2',
            })
        );
        const diff = diffProfile(before, after);
        const added = diff.events.filter((e) => e.kind === 'added');
        expect(added).toHaveLength(2);
        expect(diff.events.slice(-2).map((e) => e.kind)).toEqual([
            'added',
            'added',
        ]);
        expect(added[0].anchor).toBe('change-event-0');
        expect(texts(before, after)).toContain(
            'New event, Dec 17, 2026: Charged: Charged with a new offense.'
        );
    });

    it('marks a removed event where it was', () => {
        const before = thao();
        const after = structuredClone(before);
        const [gone] = after.events.splice(1, 1);
        const diff = diffProfile(before, after);
        expect(diff.events).toHaveLength(before.events.length);
        expect(diff.events[1]).toMatchObject({ kind: 'removed', item: gone });
        expect(texts(before, after)[0]).toMatch(
            /^Removed event, May 26, 2020: Fired:/
        );
    });

    it('marks a changed event with the fields that changed', () => {
        const before = thao();
        const after = structuredClone(before);
        after.events[0] = { ...after.events[0], description: 'Edited.' };
        const diff = diffProfile(before, after);
        expect(diff.events[0]).toMatchObject({
            kind: 'changed',
            fields: ['description'],
            before: before.events[0],
        });
        expect(diff.events.filter((e) => e.kind)).toHaveLength(1);
        expect(texts(before, after)).toEqual([
            'Changed event, May 25, 2020 (description): Incident: Edited.',
        ]);
    });

    it('matches an event by its link when its date was corrected', () => {
        const before = thao();
        const after = structuredClone(before);
        after.events[1] = { ...after.events[1], date: '2020-05-27' };
        const diff = diffProfile(before, after);
        expect(diff.events[1]).toMatchObject({
            kind: 'changed',
            fields: ['date'],
        });
    });

    it('says what changed in the case status, position, employment and summary', () => {
        const before = thao();
        const after = structuredClone(before);
        after.caseStatus = {
            ...before.caseStatus!,
            value: 'pardoned',
            date: '2026-12-17',
        };
        after.position = 'Sergeant';
        after.employment = { ...before.employment, separation: 'decertified' };
        after.summary = { ...before.summary!, text: 'A new summary.' };
        after.keywords = [...before.keywords, 'Pardon'];
        const diff = diffProfile(before, after);
        expect(diff.fields.caseStatus).toMatchObject({
            kind: 'changed',
            parts: ['value', 'date'],
        });
        expect(diff.fields.employment).toMatchObject({
            kind: 'changed',
            parts: ['separation'],
        });
        expect(diff.fields.summary).toMatchObject({
            kind: 'changed',
            parts: ['text'],
            after: 'A new summary.',
        });
        expect(texts(before, after)).toEqual([
            `Position: ${before.position} → Sergeant`,
            'Employment: Fired → Decertified',
            'Case status: Convicted → Pardoned (and its date)',
            'Tag added: Pardon',
            'Summary edited',
        ]);
    });

    it('says when a field is added or removed', () => {
        const before = thao();
        const after = structuredClone(before);
        delete after.caseStatus;
        after.employment = { employed: 'unknown' };
        after.district = 'Third Precinct';
        after.districtUrl = 'https://news.example/precinct';
        const lines = texts(before, after);
        expect(lines).toContain('District added: Third Precinct');
        expect(lines).toContain(
            'Case status removed (was Convicted, as of Nov 3, 2025)'
        );
        expect(lines).toContain(
            'Employment removed (was Fired, as of May 26, 2020)'
        );
    });

    it('lists news links and media', () => {
        const before = thao();
        const after = structuredClone(before);
        after.sources.unshift({
            url: 'https://news.example/a',
            title: 'A story',
            date: '2026-12-17',
        });
        after.media.push({
            type: 'article',
            url: 'https://news.example/b',
            title: 'B story',
            date: '',
            source: 'News',
        });
        expect(texts(before, after)).toEqual([
            'New article: B story',
            'New news link, Dec 17, 2026: A story',
        ]);
    });
});

describe('diffList', () => {
    const anchor = (n: number) => `a-${n}`;
    it('keeps removed items after the item they followed', () => {
        const rows = diffList(
            ['a', 'b', 'c', 'd'],
            ['a', 'x', 'd'],
            [],
            anchor
        );
        expect(rows.map((r) => [r.item, r.kind ?? ''])).toEqual([
            ['a', ''],
            ['b', 'removed'],
            ['c', 'removed'],
            ['x', 'added'],
            ['d', ''],
        ]);
    });

    it('puts a removed first item first', () => {
        const rows = diffList(['a', 'b'], ['b'], [], anchor);
        expect(rows.map((r) => r.kind ?? '')).toEqual(['removed', '']);
    });

    it('tells equal items apart', () => {
        const rows = diffList(['a', 'a', 'b'], ['a', 'b'], [], anchor);
        expect(rows.map((r) => [r.item, r.kind ?? ''])).toEqual([
            ['a', ''],
            ['a', 'removed'],
            ['b', ''],
        ]);
        expect(rows[1].anchor).toBe('a-0');
    });
});

describe('harm and kind', () => {
    it('show as a changed event', () => {
        const before = thao();
        const after = structuredClone(before);
        after.events[0] = {
            ...after.events[0],
            harm: 'death',
            kind: 'violence',
        };
        expect(texts(before, after).join()).toMatch(
            /Changed event, .*\(harm, kind of conduct\)/
        );
    });
});
