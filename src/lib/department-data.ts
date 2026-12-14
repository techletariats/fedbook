// Turns data/departments.csv and data/department_links.csv into src/data/departments.json.
// Pure, like profile-data.ts: scripts/build-data.ts does the file reading and writing, and Node
// runs this file directly, so use only erasable TypeScript (no enums or namespaces).
import {
    isHttpUrl,
    isRealDate,
    isStateCode,
    readTable,
    type StateCode,
} from './profile-data.ts';

export const DEPARTMENT_COLUMNS = [
    'id',
    'name',
    'state',
    'city',
    'website',
    'about',
    'about_url',
    'about_source',
] as const;

export const DEPARTMENT_LINK_COLUMNS = [
    'department_id',
    'type',
    'url',
    'title',
    'date',
] as const;

/**
 * Kinds of links. The value goes in department_links.csv's `type` column. `hosts` are the only
 * sites a social link may point to, so a wrong paste is caught.
 */
export const DEPARTMENT_LINK_TYPES = {
    complaints: { label: 'File a complaint', hosts: [] },
    records: { label: 'Request public records', hosts: [] },
    facebook: { label: 'Facebook', hosts: ['facebook.com'] },
    x: { label: 'X', hosts: ['x.com', 'twitter.com'] },
    instagram: { label: 'Instagram', hosts: ['instagram.com'] },
    threads: { label: 'Threads', hosts: ['threads.com', 'threads.net'] },
    bluesky: { label: 'Bluesky', hosts: ['bsky.app'] },
    tiktok: { label: 'TikTok', hosts: ['tiktok.com'] },
    youtube: { label: 'YouTube', hosts: ['youtube.com'] },
    linkedin: { label: 'LinkedIn', hosts: ['linkedin.com'] },
    news: { label: 'News', hosts: [] },
} as const satisfies Record<
    string,
    { label: string; hosts: readonly string[] }
>;

export type DepartmentLinkType = keyof typeof DEPARTMENT_LINK_TYPES;

export interface DepartmentLink {
    type: DepartmentLinkType;
    url: string;
    /** The headline for news; otherwise a label that replaces the type's own, or empty. */
    title: string;
    /** YYYY-MM-DD for news, else empty. */
    date: string;
}

export interface DepartmentRecord {
    id: string;
    /** Exactly as the profiles' `department`. */
    name: string;
    state: StateCode | '';
    city: string;
    website: string;
    /** Never present without its link. */
    about?: { text: string; url: string; source: string };
    /** In the order of DEPARTMENT_LINK_TYPES, news last and newest first. */
    links: DepartmentLink[];
}

/**
 * A department's page address, made from its name: "St. Anthony Police Department" →
 * "st-anthony-police-department". Made from the name so that a department has the same address
 * before and after someone adds its row.
 */
export function departmentId(name: string): string {
    return name
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[̀-ͯ.'’]/g, '')
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

export const departmentPath = (name: string) =>
    `/departments/${departmentId(name)}`;

/** The same page written two ways (http, www., a trailing slash) counts as one link. */
const linkKey = (url: string) =>
    url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '');

const siteOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

export interface DepartmentInput {
    /** Contents of data/departments.csv. */
    departments: string;
    /** Contents of data/department_links.csv. */
    links: string;
    /** Every profile's `department`, repeats included. */
    profileDepartments: string[];
}

/**
 * Checks every row and builds the departments. Any error means nothing should be written.
 * `missing` lists departments that profiles use but have no row yet: that's fine (their page
 * shows the profiles alone), so adding a profile never needs a department first.
 */
export function buildDepartments(input: DepartmentInput): {
    departments: DepartmentRecord[];
    missing: string[];
    errors: string[];
} {
    const errors: string[] = [];
    const departments: DepartmentRecord[] = [];
    const byId = new Map<string, DepartmentRecord>();
    /** Ids whose own row failed, so their links don't pile on more errors. */
    const rejected = new Set<string>();
    const used = new Set(input.profileDepartments);

    // Two spellings with one address would silently share a page.
    const spelling = new Map<string, string>();
    for (const name of used) {
        const id = departmentId(name);
        const other = spelling.get(id);
        if (!id)
            errors.push(`department "${name}" needs letters or numbers in it`);
        else if (other)
            errors.push(
                `profiles spell one department two ways: "${other}" and "${name}". Use one`
            );
        else spelling.set(id, name);
    }

    const table = readTable(input.departments);
    const missingColumns = DEPARTMENT_COLUMNS.filter(
        (c) => !table.header.includes(c)
    );
    if (missingColumns.length > 0)
        return {
            departments,
            missing: [],
            errors: [
                ...errors,
                `data/departments.csv: missing column(s) ${missingColumns.join(', ')}`,
            ],
        };

    for (const { line, values: v } of table.rows) {
        const problems: string[] = [];
        const state = v.state.toUpperCase();

        if (!v.name) problems.push('name is empty');
        else if (!used.has(v.name))
            problems.push(
                `no profile has the department "${v.name}" (write it exactly as the profiles do)`
            );
        if (v.name && v.id !== departmentId(v.name))
            problems.push(
                `id "${v.id}" must be "${departmentId(v.name)}", made from the name`
            );
        else if (byId.has(v.id) || rejected.has(v.id))
            problems.push(`id "${v.id}" is already used`);
        if (state && !isStateCode(state))
            problems.push(
                `state "${v.state}" must be a two-letter code, like OH`
            );
        if (v.website && !isHttpUrl(v.website))
            problems.push(`website isn't a web address`);
        if (v.about && !v.about_url)
            problems.push(
                'about has no about_url (every claim needs a source)'
            );
        if (v.about_url && !isHttpUrl(v.about_url))
            problems.push(`about_url isn't a web address`);
        if (!v.about && (v.about_url || v.about_source))
            problems.push('about is empty but its source is set');

        if (problems.length > 0) {
            rejected.add(v.id);
            errors.push(
                ...problems.map(
                    (p) => `data/departments.csv line ${line}: ${p}`
                )
            );
            continue;
        }

        const department: DepartmentRecord = {
            id: v.id,
            name: v.name,
            state: state as StateCode | '',
            city: v.city,
            website: v.website,
            links: [],
        };
        if (v.about)
            department.about = {
                text: v.about,
                url: v.about_url,
                source: v.about_source || siteOf(v.about_url),
            };
        byId.set(v.id, department);
        departments.push(department);
    }

    errors.push(...readLinks(input.links, byId, rejected));

    const order = Object.keys(DEPARTMENT_LINK_TYPES);
    for (const d of departments)
        d.links.sort(
            (a, b) =>
                order.indexOf(a.type) - order.indexOf(b.type) ||
                b.date.localeCompare(a.date)
        );

    const missing = [...used]
        .filter((n) => !byId.has(departmentId(n)))
        .sort((a, b) => a.localeCompare(b));
    return { departments, missing, errors };
}

/** Checks data/department_links.csv and adds each row to its department. Returns the problems. */
function readLinks(
    text: string,
    byId: Map<string, DepartmentRecord>,
    rejected: Set<string>
): string[] {
    const errors: string[] = [];
    const table = readTable(text);
    const missing = DEPARTMENT_LINK_COLUMNS.filter(
        (c) => !table.header.includes(c)
    );
    if (missing.length > 0)
        return [
            `data/department_links.csv: missing column(s) ${missing.join(', ')}`,
        ];

    for (const { line, values: v } of table.rows) {
        const problems: string[] = [];
        const department = byId.get(v.department_id);
        const validUrl = isHttpUrl(v.url);

        if (!department && !rejected.has(v.department_id))
            problems.push(
                `no row in departments.csv has the id "${v.department_id}"`
            );
        if (!validUrl) problems.push(`url isn't a web address`);
        if (!Object.hasOwn(DEPARTMENT_LINK_TYPES, v.type))
            problems.push(
                `type "${v.type}" must be one of: ${Object.keys(DEPARTMENT_LINK_TYPES).join(', ')}`
            );
        else if (validUrl) {
            const hosts: readonly string[] =
                DEPARTMENT_LINK_TYPES[v.type as DepartmentLinkType].hosts;
            const site = siteOf(v.url);
            if (
                hosts.length > 0 &&
                !hosts.some((h) => site === h || site.endsWith(`.${h}`))
            )
                problems.push(`a ${v.type} link must be on ${hosts[0]}`);
        }
        if (v.type === 'news') {
            if (!v.title) problems.push('title is empty (the headline)');
            if (!isRealDate(v.date))
                problems.push(
                    `date "${v.date}" must be a real date written YYYY-MM-DD`
                );
        } else if (v.date) problems.push('date is only for news');
        if (
            department &&
            [department.website, ...department.links.map((l) => l.url)].some(
                (u) => u && linkKey(u) === linkKey(v.url)
            )
        )
            problems.push(`${v.url} is listed twice for ${v.department_id}`);

        if (problems.length > 0) {
            errors.push(
                ...problems.map(
                    (p) => `data/department_links.csv line ${line}: ${p}`
                )
            );
            continue;
        }
        department?.links.push({
            type: v.type as DepartmentLinkType,
            url: v.url,
            title: v.title,
            date: v.date,
        });
    }
    return errors;
}
