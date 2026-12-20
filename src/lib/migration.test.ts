import { describe, expect, it } from 'vitest';

import { fixtureDepartments, fixtureProfiles } from '@/test/fixtures';
import { profileDoc, target } from '@/test/firestore';
import { documentName, fromFields, toFields } from './firestore-rest';
import { planMigration } from './migration';

const NOW = '2026-12-20T12:00:00.000Z';
const profiles = fixtureProfiles();
const departments = fixtureDepartments();
const legacy = (i: number) => profileDoc(profiles[i], { order: i });

const base = {
    target,
    now: NOW,
    profileDocs: profiles.slice(0, 3).map((_, i) => legacy(i)),
    departmentDocs: [],
    bundledProfiles: profiles.slice(0, 4),
    bundledDepartments: departments.slice(0, 2),
};

describe('pnpm migrate:firestore (the plan a dry run prints)', () => {
    it('marks every existing profile published, changing only the new fields', () => {
        const plan = planMigration(base);
        expect(plan.marked).toEqual(profiles.slice(0, 3).map((p) => p.id));
        const first = plan.writes[0];
        expect(first).toMatchObject({
            currentDocument: { exists: true },
            updateMask: {
                fieldPaths: [
                    'publishStatus',
                    'createdAt',
                    'publishedAt',
                    'updatedAt',
                ],
            },
        });
        expect('update' in first && fromFields(first.update.fields)).toEqual({
            publishStatus: 'published',
            createdAt: `${profiles[0].added}T00:00:00.000Z`,
            publishedAt: `${profiles[0].added}T00:00:00.000Z`,
            updatedAt: NOW,
        });
    });

    it('adds a bundled profile Firestore lacked (live on the old site), after the rest', () => {
        const plan = planMigration(base);
        expect(plan.addedProfiles).toEqual([profiles[3].id]);
        const write = plan.writes.find(
            (w) =>
                'update' in w &&
                w.update.name.endsWith(`profiles/${profiles[3].id}`)
        );
        expect(write).toMatchObject({ currentDocument: { exists: false } });
        expect(
            write && 'update' in write && fromFields(write.update.fields)
        ).toMatchObject({
            id: profiles[3].id,
            publishStatus: 'published',
            order: 3,
        });
    });

    it('imports departments as published', () => {
        const plan = planMigration(base);
        expect(plan.addedDepartments).toEqual(
            departments.slice(0, 2).map((d) => d.id)
        );
    });

    it('is idempotent: a second run has nothing to do', () => {
        const migrated = profiles
            .slice(0, 4)
            .map((p, i) =>
                profileDoc(p, { publishStatus: 'published', order: i })
            );
        const plan = planMigration({
            ...base,
            profileDocs: migrated,
            departmentDocs: departments.slice(0, 2).map((d) => ({
                name: documentName(target, `departments/${d.id}`),
                fields: toFields(d),
            })),
        });
        expect(plan.writes).toEqual([]);
        expect(plan.alreadyMigrated).toHaveLength(4);
        expect(plan.existingDepartments).toHaveLength(2);
    });

    it('keeps Firestore’s copy where it differs from profiles.json, and says so', () => {
        const edited = profileDoc(
            { ...profiles[0], position: 'Edited in Firestore' },
            { order: 0 }
        );
        const plan = planMigration({ ...base, profileDocs: [edited] });
        expect(plan.differing).toEqual([profiles[0].id]);
        expect(plan.writes[0]).toHaveProperty('updateMask');
    });

    it('never leaves a draft published: drafts already have the field', () => {
        const draft = profileDoc(profiles[0], {
            publishStatus: 'draft',
            order: 0,
        });
        const plan = planMigration({
            ...base,
            profileDocs: [draft],
            bundledProfiles: [],
            bundledDepartments: [],
        });
        expect(plan.writes).toEqual([]);
    });
});
