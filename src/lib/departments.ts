// Department pages: the published department rows (Firestore, getDepartmentRows()) joined with
// the profiles. Pure: no React or Next. Pages pass in getProfiles(), so a new profile shows up on
// its department's page, and a department without a row still gets a page.

import {
    DEPARTMENT_LINK_TYPES,
    departmentId,
    departmentPath,
    type DepartmentLink,
    type DepartmentRecord,
} from './department-data';
import { STATES, type Profile, type StateCode } from './profiles';

export { DEPARTMENT_LINK_TYPES, departmentId, departmentPath };
export type { DepartmentLink, DepartmentRecord };

/** A department and everyone on Fedbook from it, in the order the profiles came. */
export interface Department extends DepartmentRecord {
    profiles: Profile[];
}

/** The value every profile shares, or empty when they differ. */
function shared<K extends 'state' | 'city'>(
    profiles: Profile[],
    key: K
): Profile[K] | '' {
    const first = profiles[0][key];
    return profiles.every((p) => p[key] === first) ? first : '';
}

/** Every department with a published profile, A to Z, with its row when it has one. */
export function listDepartments(
    profiles: Profile[],
    rows: DepartmentRecord[]
): Department[] {
    const members = new Map<string, Profile[]>();
    for (const p of profiles) {
        const id = departmentId(p.department);
        members.set(id, [...(members.get(id) ?? []), p]);
    }
    const known = new Set(rows.map((r) => r.id));
    // A row whose people aren't published (yet) has no page.
    const fromRows = rows
        .filter((r) => members.has(r.id))
        .map((r) => ({ ...r, profiles: members.get(r.id) ?? [] }));
    // No row yet: only what the profiles agree on.
    const fromProfiles = [...members]
        .filter(([id]) => !known.has(id))
        .map(([id, people]): Department => {
            const state = shared(people, 'state');
            return {
                id,
                name: people[0].department,
                state,
                city: state ? shared(people, 'city') : '',
                website:
                    people.find((p) => p.departmentUrl)?.departmentUrl ?? '',
                links: [],
                profiles: people,
            };
        });
    return [...fromRows, ...fromProfiles].sort((a, b) =>
        a.name.localeCompare(b.name)
    );
}

export function findDepartment(
    profiles: Profile[],
    id: string,
    rows: DepartmentRecord[]
): Department | undefined {
    return listDepartments(profiles, rows).find((d) => d.id === id);
}

/** Departments by state, A to Z by the state's name; those without a state go last. */
export function departmentsByState(
    departments: Department[]
): { state: StateCode | ''; departments: Department[] }[] {
    const groups = new Map<StateCode | '', Department[]>();
    for (const d of departments)
        groups.set(d.state, [...(groups.get(d.state) ?? []), d]);
    const name = (s: StateCode | '') => (s ? STATES[s] : '￿');
    return [...groups]
        .map(([state, list]) => ({ state, departments: list }))
        .sort((a, b) => (name(a.state) < name(b.state) ? -1 : 1));
}
