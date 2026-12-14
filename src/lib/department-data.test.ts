import { describe, expect, it } from 'vitest';

import {
    buildDepartments,
    DEPARTMENT_COLUMNS,
    DEPARTMENT_LINK_COLUMNS,
    departmentId,
    departmentPath,
    type DepartmentInput,
} from './department-data';

const csv = (
    columns: readonly string[],
    rows: Record<string, string>[],
    base: Record<string, string>
) =>
    [
        columns.join(','),
        ...rows.map((r) =>
            columns.map((c) => `"${{ ...base, ...r }[c] ?? ''}"`).join(',')
        ),
    ].join('\n');

const departments = (...rows: Record<string, string>[]) =>
    csv(DEPARTMENT_COLUMNS, rows, {
        id: 'springfield-police-department',
        name: 'Springfield Police Department',
        state: 'il',
        city: 'Springfield',
        website: 'https://police.example.gov/',
    });
const links = (...rows: Record<string, string>[]) =>
    csv(DEPARTMENT_LINK_COLUMNS, rows, {
        department_id: 'springfield-police-department',
    });
const story = {
    type: 'news',
    url: 'https://news.example/a',
    title: 'A story',
    date: '2024-01-02',
};

const build = (over: Partial<DepartmentInput> = {}) =>
    buildDepartments({
        departments: departments({}),
        links: links(),
        profileDepartments: ['Springfield Police Department'],
        ...over,
    });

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

describe('buildDepartments', () => {
    it('builds a department, its about and its links, news newest first', () => {
        const {
            departments: built,
            errors,
            missing,
        } = build({
            departments: departments({
                about: 'The city police.',
                about_url: 'https://www.example.org/springfield',
            }),
            links: links(
                story,
                { ...story, url: 'https://news.example/b', date: '2025-01-02' },
                {
                    type: 'facebook',
                    url: 'https://www.facebook.com/springfieldpd',
                }
            ),
        });
        expect(errors).toEqual([]);
        expect(missing).toEqual([]);
        expect(built).toHaveLength(1);
        expect(built[0]).toMatchObject({
            state: 'IL',
            about: { text: 'The city police.', source: 'example.org' },
        });
        expect(built[0].links.map((l) => l.url)).toEqual([
            'https://www.facebook.com/springfieldpd',
            'https://news.example/b',
            'https://news.example/a',
        ]);
    });

    it("lists a profile's department without a row as missing, not an error", () => {
        const result = build({
            profileDepartments: ['Springfield Police Department', 'New PD'],
        });
        expect(result.errors).toEqual([]);
        expect(result.missing).toEqual(['New PD']);
    });

    it.each([
        ['an about without its source', { about: 'Text.' }, 'no about_url'],
        [
            'a source without an about',
            { about_url: 'https://a.example' },
            'about is empty',
        ],
        [
            'a bad about_url',
            { about: 'Text.', about_url: 'wiki' },
            "about_url isn't",
        ],
        ['a bad website', { website: 'police.gov' }, "website isn't"],
        ['a bad state', { state: 'Illinois' }, 'two-letter code'],
        [
            'an id not made from the name',
            { id: 'springfield-pd' },
            'must be "springfield-police-department"',
        ],
        [
            'a name no profile uses',
            { id: 'other-pd', name: 'Other PD' },
            'no profile has the department',
        ],
    ])('refuses %s', (_, over, message) => {
        const { errors } = build({ departments: departments(over) });
        expect(errors.join('\n')).toContain(message);
    });

    it('refuses the same department twice', () => {
        const { errors } = build({ departments: departments({}, {}) });
        expect(errors).toEqual([
            'data/departments.csv line 3: id "springfield-police-department" is already used',
        ]);
    });

    it('refuses two spellings of one department', () => {
        const { errors } = build({
            departments: departments(),
            profileDepartments: ['St. Anthony Police', 'St Anthony Police'],
        });
        expect(errors.join()).toContain('two ways');
    });

    it.each([
        [
            'an unknown department',
            { ...story, department_id: 'nobody' },
            'no row in departments.csv',
        ],
        ['an unknown type', { ...story, type: 'myspace' }, 'must be one of'],
        ['a bad url', { ...story, url: 'news.example' }, "url isn't"],
        ['news without a headline', { ...story, title: '' }, 'title is empty'],
        [
            'news without a real date',
            { ...story, date: '2024-02-30' },
            'real date',
        ],
        [
            'a date on anything else',
            { type: 'records', url: 'https://a.example', date: '2024-01-02' },
            'only for news',
        ],
        [
            'a social link on another site',
            { type: 'x', url: 'https://notx.com/pd' },
            'must be on x.com',
        ],
        [
            'the website again',
            { type: 'records', url: 'http://www.police.example.gov' },
            'listed twice',
        ],
    ])('refuses %s', (_, row, message) => {
        const { errors } = build({ links: links(row) });
        expect(errors.join('\n')).toContain(message);
    });

    it('refuses the same link twice', () => {
        const { errors } = build({
            links: links(story, { ...story, url: `${story.url}/` }),
        });
        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain(
            'line 3: https://news.example/a/ is listed twice'
        );
    });

    it('refuses files without their columns', () => {
        expect(build({ departments: '' }).errors[0]).toContain(
            'missing column'
        );
        expect(build({ links: '' }).errors[0]).toContain('missing column');
    });

    it("doesn't repeat a bad row's problem for each of its links", () => {
        const { errors } = build({
            departments: departments({ state: 'zz' }),
            links: links(story),
        });
        expect(errors).toHaveLength(1);
    });
});
