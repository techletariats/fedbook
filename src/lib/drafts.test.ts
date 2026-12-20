import { describe, expect, it } from 'vitest';

import { fixtureDepartments, fixtureProfiles } from '@/test/fixtures';
import { target } from '@/test/firestore';
import { planDraft, readDraftFile, type ExistingState } from './drafts';
import { fromFields } from './firestore-rest';

const NOW = '2026-12-20T12:00:00.000Z';
const [person, other] = fixtureProfiles();
const nobody: ExistingState = {
    profile: null,
    departmentExists: false,
    others: [
        { id: other.id, department: other.department, meta: { order: 4 } },
    ],
};
const plan = (
    input: { profile: unknown; department?: unknown },
    existing: Partial<ExistingState> = {},
    force = false
) => planDraft(input, { ...nobody, ...existing }, { target, now: NOW, force });

describe('pnpm draft:add', () => {
    it('reads a bare profile or { profile, department }', () => {
        expect(readDraftFile(person)).toEqual({ profile: person });
        expect(readDraftFile({ profile: person, department: 1 })).toEqual({
            profile: person,
            department: 1,
        });
    });

    it('adds a new person as a draft, after everyone else', () => {
        const p = plan({ profile: person });
        expect(p.kind).toBe('draft');
        expect(p.writes).toHaveLength(1);
        const w = p.writes[0];
        expect(w).toMatchObject({ currentDocument: { exists: false } });
        expect('update' in w && fromFields(w.update.fields)).toMatchObject({
            publishStatus: 'draft',
            createdAt: NOW,
            order: 5,
        });
    });

    it('runs the same checks as the editor, and writes nothing on an error', () => {
        const p = plan({
            profile: { ...person, sources: [], events: [], summary: undefined },
        });
        expect(p.kind).toBe('none');
        expect(p.writes).toEqual([]);
        expect(p.errors.join()).toMatch(/every profile needs a source/);
    });

    it('replaces a draft', () => {
        const p = plan(
            { profile: { ...person, position: 'Sergeant' } },
            {
                profile: {
                    profile: person,
                    meta: { publishStatus: 'draft', createdAt: 'c' },
                },
            }
        );
        expect(p.kind).toBe('update-draft');
        expect(
            'update' in p.writes[0] && fromFields(p.writes[0].update.fields)
        ).toMatchObject({
            position: 'Sergeant',
            publishStatus: 'draft',
            createdAt: 'c',
        });
    });

    it('never touches a published profile: changes wait as a revision', () => {
        const changed = {
            ...person,
            events: [
                ...person.events,
                {
                    date: '2026-12-01',
                    type: 'investigation',
                    description: 'The FBI opened an investigation.',
                    url: 'https://news.example/fbi',
                },
            ],
        };
        const p = plan(
            { profile: changed },
            {
                profile: {
                    profile: person,
                    meta: { publishStatus: 'published' },
                },
            }
        );
        expect(p.kind).toBe('revision');
        expect(p.writes).toHaveLength(1);
        expect('update' in p.writes[0] && p.writes[0].update.name).toMatch(
            new RegExp(`revisions/${person.id}$`)
        );
        expect(p.notes.join('\n')).toMatch(/events: 1 added/);
    });

    it('treats a document from before the migration as published', () => {
        const p = plan(
            { profile: { ...person, position: 'Sergeant' } },
            { profile: { profile: person, meta: {} } }
        );
        expect(p.kind).toBe('revision');
    });

    it('does nothing when a published profile already matches', () => {
        const p = plan(
            { profile: person },
            {
                profile: {
                    profile: person,
                    meta: { publishStatus: 'published' },
                },
            }
        );
        expect(p).toMatchObject({ kind: 'none', errors: [], writes: [] });
    });

    it('refuses a rejected profile unless forced', () => {
        const existing = {
            profile: {
                profile: person,
                meta: { publishStatus: 'rejected' as const },
            },
        };
        expect(plan({ profile: person }, existing).errors.join()).toMatch(
            /--force/
        );
        const forced = plan({ profile: person }, existing, true);
        expect(
            'update' in forced.writes[0] &&
                fromFields(forced.writes[0].update.fields)
        ).toMatchObject({
            publishStatus: 'draft',
        });
    });

    it('adds a new department as a draft, and leaves an existing one alone', () => {
        const department = fixtureDepartments().find(
            (d) => d.name === person.department
        );
        const p = plan({ profile: person, department });
        expect(p.writes).toHaveLength(2);
        expect('update' in p.writes[1] && p.writes[1].update.name).toMatch(
            /departments\//
        );
        expect(
            plan({ profile: person, department }, { departmentExists: true })
                .writes
        ).toHaveLength(1);
    });

    it('refuses a department that is not the profile’s, or a second spelling', () => {
        const [dept] = fixtureDepartments().filter(
            (d) => d.name !== person.department
        );
        expect(
            plan({ profile: person, department: dept }).errors.join()
        ).toMatch(/isn't the profile's department/);
        const respelled = plan(
            { profile: person },
            {
                others: [
                    {
                        id: 'someone-else',
                        department: person.department
                            .replace(/ /, '  ')
                            .replace('Department', 'Department.'),
                        meta: {},
                    },
                ],
            }
        );
        expect(respelled.errors.join()).toMatch(/spelled two ways/);
    });
});
