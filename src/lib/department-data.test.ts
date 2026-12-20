import { describe, expect, it } from 'vitest';

import { fixtureDepartments } from '@/test/fixtures';
import {
    departmentId,
    departmentPath,
    spellingConflicts,
    validateDepartment,
} from './department-data';

describe('departmentId', () => {
    it.each([
        ['St. Anthony Police Department', 'st-anthony-police-department'],
        ['U.S. House of Representatives', 'us-house-of-representatives'],
        [
            "Rankin County Sheriff's Department",
            'rankin-county-sheriffs-department',
        ],
        [
            'Milwaukee County Circuit Court (Branch 31)',
            'milwaukee-county-circuit-court-branch-31',
        ],
        ['Parks & Recreation, Cañon City', 'parks-and-recreation-canon-city'],
    ])('%s', (name, id) => {
        expect(departmentId(name)).toBe(id);
        expect(departmentPath(name)).toBe(`/departments/${id}`);
    });
});

const base = () => ({
    id: 'springfield-police-department',
    name: 'Springfield Police Department',
    state: 'il',
    city: 'Springfield',
    website: 'https://springfield.example.gov',
    links: [] as Record<string, string>[],
});

describe('validateDepartment', () => {
    it('accepts every stored department unchanged', () => {
        for (const d of fixtureDepartments())
            expect(validateDepartment(d), d.id).toEqual({
                department: d,
                errors: [],
            });
    });

    it('orders links by kind, news last and newest first, and names the about source', () => {
        const { department } = validateDepartment({
            ...base(),
            about: {
                text: 'A department.',
                url: 'https://www.wikipedia.org/x',
            },
            links: [
                {
                    type: 'news',
                    url: 'https://n.example/1',
                    title: 'Old',
                    date: '2020-01-01',
                },
                {
                    type: 'news',
                    url: 'https://n.example/2',
                    title: 'New',
                    date: '2022-01-01',
                },
                {
                    type: 'facebook',
                    url: 'https://www.facebook.com/spd',
                    title: '',
                    date: '',
                },
            ],
        });
        expect(department?.state).toBe('IL');
        expect(department?.about?.source).toBe('wikipedia.org');
        expect(department?.links.map((l) => l.title || l.type)).toEqual([
            'facebook',
            'New',
            'Old',
        ]);
    });

    it('makes the id from the name', () => {
        expect(
            validateDepartment({ ...base(), id: 'spd' }).errors.join()
        ).toMatch(/must be "springfield-police-department"/);
        expect(
            validateDepartment({ ...base(), id: undefined }).department?.id
        ).toBe('springfield-police-department');
    });

    it('needs a source for the about, and news needs a headline and date', () => {
        const errors = validateDepartment({
            ...base(),
            about: { text: 'Says things.', url: '' },
            links: [
                { type: 'news', url: 'https://n.example', title: '', date: '' },
            ],
        }).errors.join('\n');
        expect(errors).toMatch(/about has no url/);
        expect(errors).toMatch(/title is empty/);
        expect(errors).toMatch(/date ""/);
    });

    it('keeps social links on their own site, and each link once', () => {
        const errors = validateDepartment({
            ...base(),
            links: [
                { type: 'x', url: 'https://facebook.com/spd' },
                { type: 'records', url: 'https://springfield.example.gov/' },
            ],
        }).errors.join('\n');
        expect(errors).toMatch(/a x link must be on x.com/);
        expect(errors).toMatch(/listed twice/);
    });
});

describe('spellingConflicts', () => {
    it('refuses two spellings with one address', () => {
        expect(
            spellingConflicts([
                'St. Anthony Police Department',
                'St Anthony Police Department',
                'St. Anthony Police Department',
            ])
        ).toHaveLength(1);
        expect(spellingConflicts(['A Dept', 'B Dept'])).toEqual([]);
    });
});
