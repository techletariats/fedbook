import { describe, expect, it } from 'vitest';

import { fixtureDepartments, fixtureProfiles } from '@/test/fixtures';
import {
    departmentsByState,
    findDepartment,
    listDepartments,
    type DepartmentRecord,
} from './departments';
import { type Profile } from './profiles';

const person = (over: Partial<Profile>): Profile => ({
    id: 'jane-roe',
    role: 'police',
    name: 'Jane Roe',
    position: 'Officer',
    employment: { employed: 'unknown' },
    department: 'Springfield Police Department',
    departmentUrl: 'https://example.gov',
    state: 'IL',
    city: 'Springfield',
    district: '',
    districtUrl: '',
    keywords: [],
    details: [],
    image: '',
    events: [],
    sources: [],
    media: [],
    ...over,
});
const senate: DepartmentRecord = {
    id: 'us-senate',
    name: 'U.S. Senate',
    state: 'DC',
    city: 'Washington',
    website: 'https://www.senate.gov/',
    links: [],
};

describe('listDepartments', () => {
    it("uses the row's place, not its people's, and gives one page for all of them", () => {
        const people = [
            person({ id: 'a-a', department: 'U.S. Senate', state: 'NY' }),
            person({ id: 'b-b', department: 'U.S. Senate', state: 'NJ' }),
        ];
        const list = listDepartments(people, [senate]);
        expect(list).toHaveLength(1);
        expect(list[0]).toMatchObject({ state: 'DC', city: 'Washington' });
        expect(list[0].profiles.map((p) => p.id)).toEqual(['a-a', 'b-b']);
    });

    it('makes a page from the profiles when there is no row', () => {
        const found = findDepartment(
            [person({})],
            'springfield-police-department',
            []
        );
        expect(found).toMatchObject({
            name: 'Springfield Police Department',
            state: 'IL',
            city: 'Springfield',
            website: 'https://example.gov',
            links: [],
        });
        expect(found?.about).toBeUndefined();
    });

    it("leaves out a place the profiles don't agree on", () => {
        const people = [person({ city: 'A' }), person({ city: 'B' })];
        expect(listDepartments(people, [])[0]).toMatchObject({
            state: 'IL',
            city: '',
        });
        people[1].state = 'MO';
        expect(listDepartments(people, [])[0].state).toBe('');
    });

    it('returns undefined for an unknown id', () => {
        expect(findDepartment([], 'nobody', [])).toBeUndefined();
    });

    it('puts every stored profile in exactly one department', () => {
        const list = listDepartments(fixtureProfiles(), fixtureDepartments());
        expect(list.flatMap((d) => d.profiles)).toHaveLength(
            fixtureProfiles().length
        );
        expect(list.length).toBe(fixtureDepartments().length);
    });

    it('gives no page to a row whose people are not published', () => {
        expect(listDepartments([], [senate])).toEqual([]);
    });
});

describe('departmentsByState', () => {
    it("sorts by the state's name, with no state last", () => {
        const list = listDepartments(
            [
                person({ department: 'X', state: '' }),
                person({ department: 'Y', state: 'AK' }),
                person({ department: 'Z', state: 'AL' }),
            ],
            []
        );
        expect(departmentsByState(list).map((g) => g.state)).toEqual([
            'AL',
            'AK',
            '',
        ]);
    });
});
