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
import { STATES, hasPhoto, type Profile, type StateCode } from './profiles';
import { commendationCount, recordScore, scoreBarText } from './record-score';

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

/** One officer of a department, with what their score bar shows. */
export interface OfficerStanding {
    profile: Profile;
    score: number;
    /** `commendation` events: green "Commended" at score 0 when there's at least one. */
    commendations: number;
    /** "Jane Roe, Harm level 60 High" or "Jane Roe, Commended 2 Honors" (`scoreBarText()`). */
    label: string;
}

/**
 * A department's officers with their scores, those with a photo first (then in the order the
 * profiles came), for the avatar row on /departments. From the profiles already loaded: no reads.
 */
export function officerStandings(profiles: Profile[]): OfficerStanding[] {
    return [
        ...profiles.filter(hasPhoto),
        ...profiles.filter((p) => !hasPhoto(p)),
    ].map((profile) => {
        const { score } = recordScore(profile);
        const commendations = commendationCount(profile);
        const { label, value } = scoreBarText(score, commendations);
        return {
            profile,
            score,
            commendations,
            label: `${profile.name}, ${label} ${value}`,
        };
    });
}

/**
 * How many have documented harm (score above 0) and how many are commended (score 0 with a
 * commendation), the same split as the score bar. Everyone else is neutral.
 */
export function standingCounts(standings: OfficerStanding[]): {
    harm: number;
    commended: number;
} {
    return {
        harm: standings.filter((s) => s.score > 0).length,
        commended: standings.filter((s) => s.score === 0 && s.commendations > 0)
            .length,
    };
}

/**
 * "2 profiles · 1 harm · 1 commended", leaving out counts of 0; one profile reads "1 profile ·
 * Harm" or "1 profile · Commended".
 */
export function standingSummary(
    standings: OfficerStanding[],
    withScores = true
): string[] {
    const n = standings.length;
    const parts = [`${n} ${n === 1 ? 'profile' : 'profiles'}`];
    if (!withScores) return parts;
    const { harm, commended } = standingCounts(standings);
    if (n === 1) {
        if (harm) parts.push('Harm');
        if (commended) parts.push('Commended');
        return parts;
    }
    if (harm) parts.push(`${harm} harm`);
    if (commended) parts.push(`${commended} commended`);
    return parts;
}
