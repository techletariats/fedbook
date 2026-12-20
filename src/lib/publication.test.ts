import { describe, expect, it } from 'vitest';

import { fixtureProfiles } from '@/test/fixtures';
import { target } from '@/test/firestore';
import { fromFields } from './firestore-rest';
import {
    actionsFor,
    approveRevisionWrites,
    createDraftWrite,
    describeChanges,
    nextOrder,
    nextStatus,
    revisionWrite,
    saveWrite,
    transitionWrite,
} from './publication';

const NOW = '2026-12-20T12:00:00.000Z';
const [person] = fixtureProfiles();
const fieldsOf = (w: { update?: { fields: object } } | object) =>
    fromFields(('update' in w ? w.update?.fields : {}) as never);

describe('status changes', () => {
    it('allows only the moves in the flow', () => {
        expect(nextStatus('draft', 'approve')).toBe('published');
        expect(nextStatus('published', 'unpublish')).toBe('draft');
        expect(nextStatus('draft', 'reject')).toBe('rejected');
        expect(nextStatus('published', 'reject')).toBe('rejected');
        expect(nextStatus('rejected', 'reopen')).toBe('draft');
        expect(nextStatus('published', 'approve')).toBeNull();
        expect(nextStatus('rejected', 'approve')).toBeNull();
        expect(nextStatus('draft', 'unpublish')).toBeNull();
    });

    it('offers the actions that apply', () => {
        expect(actionsFor('draft')).toEqual(['approve', 'reject']);
        expect(actionsFor('published')).toEqual(['unpublish', 'reject']);
        expect(actionsFor('rejected')).toEqual(['reopen']);
    });
});

describe('writes', () => {
    it('adds a draft without overwriting anything', () => {
        const w = createDraftWrite(target, 'profiles', person, NOW, 9);
        expect(w).toMatchObject({ currentDocument: { exists: false } });
        expect(fieldsOf(w)).toMatchObject({
            id: person.id,
            publishStatus: 'draft',
            createdAt: NOW,
            updatedAt: NOW,
            order: 9,
        });
        expect(fieldsOf(w)).not.toHaveProperty('publishedAt');
    });

    it('publishes by changing only the publication fields', () => {
        const w = transitionWrite(
            target,
            'profiles',
            person.id,
            'draft',
            'approve',
            NOW,
            12
        );
        expect(w).toMatchObject({
            updateMask: {
                fieldPaths: [
                    'publishStatus',
                    'updatedAt',
                    'publishedAt',
                    'order',
                ],
            },
            currentDocument: { exists: true },
        });
        expect(fieldsOf(w)).toEqual({
            publishStatus: 'published',
            updatedAt: NOW,
            publishedAt: NOW,
            order: 12,
        });
    });

    it('unpublishes back to a draft, keeping when it was published', () => {
        const w = transitionWrite(
            target,
            'profiles',
            person.id,
            'published',
            'unpublish',
            NOW
        );
        expect(fieldsOf(w)).toEqual({ publishStatus: 'draft', updatedAt: NOW });
    });

    it('refuses a move that does not apply', () => {
        expect(() =>
            transitionWrite(
                target,
                'profiles',
                person.id,
                'rejected',
                'approve',
                NOW
            )
        ).toThrow(/Can't approve a rejected/);
    });

    it('saves an edit with its status kept', () => {
        const w = saveWrite(
            target,
            'profiles',
            { ...person, position: 'Sergeant' },
            { publishStatus: 'published', createdAt: 'c', order: 3 },
            NOW
        );
        expect(fieldsOf(w)).toMatchObject({
            position: 'Sergeant',
            publishStatus: 'published',
            createdAt: 'c',
            updatedAt: NOW,
            order: 3,
        });
    });

    it('approves a revision by replacing the profile and removing the revision', () => {
        const proposed = { ...person, keywords: [...person.keywords, 'New'] };
        const rev = revisionWrite(target, proposed, NOW);
        expect('update' in rev && rev.update.name).toMatch(/revisions\//);
        const [save, remove] = approveRevisionWrites(
            target,
            proposed,
            { publishStatus: 'published', order: 1 },
            NOW
        );
        expect(fieldsOf(save)).toMatchObject({
            keywords: proposed.keywords,
            publishStatus: 'published',
        });
        expect(remove).toEqual({
            delete: expect.stringMatching(
                new RegExp(`revisions/${person.id}$`)
            ),
        });
    });

    it('puts a newly published profile after every other', () => {
        expect(nextOrder([{ order: 3 }, {}, { order: 7 }])).toBe(8);
        expect(nextOrder([])).toBe(0);
    });
});

describe('describeChanges', () => {
    it('says what a revision changes', () => {
        const after = {
            ...person,
            position: 'Changed',
            events: [
                ...person.events,
                {
                    date: '2026-12-01',
                    type: 'investigation' as const,
                    description: 'x',
                    url: 'https://a.example',
                },
            ],
            summary: undefined,
        };
        const changes = describeChanges(person, after);
        expect(changes).toContain('position changed');
        expect(changes).toContain('events: 1 added');
        if (person.summary) expect(changes).toContain('summary removed');
        expect(describeChanges(person, person)).toEqual([]);
    });

    it('ignores the order of keys, which Firestore changes', () => {
        const reordered = JSON.parse(
            JSON.stringify(person, (_, v) =>
                v && typeof v === 'object' && !Array.isArray(v)
                    ? Object.fromEntries(Object.entries(v).reverse())
                    : v
            )
        );
        expect(describeChanges(person, reordered)).toEqual([]);
    });
});
