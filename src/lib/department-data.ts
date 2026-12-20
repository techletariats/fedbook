// What a department is, its page address, and the checks a department passes before it's stored
// in Firestore (departments/<id>), from the admin dashboard or the migration.
// Pure, like profile-data.ts. Node runs this file directly, so use only erasable TypeScript (no
// enums or namespaces).
import {
    isHttpUrl,
    isRealDate,
    isStateCode,
    type StateCode,
} from './profile-data.ts';

/**
 * Kinds of links: a link's `type`. `hosts` are the only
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

const DEPARTMENT_KEYS = [
    'id',
    'name',
    'state',
    'city',
    'website',
    'about',
    'links',
] as const;

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const textOf = (object: Loose, key: string, errors: string[], at = '') => {
    const value = object[key];
    if (value === undefined || value === null) return '';
    if (typeof value !== 'string') {
        errors.push(`${at}${key} must be text`);
        return '';
    }
    return value.trim();
};

/**
 * Checks a department and returns it tidied, with its links in the order of
 * DEPARTMENT_LINK_TYPES, news last and newest first. `department` is null when there are errors.
 * The checks are the ones the CSV build made until 2026-12-20: the id is made from the name, an
 * about needs its link, a social link must be on its own site, news needs a headline and a date,
 * and the same link can't be listed twice.
 */
export function validateDepartment(input: unknown): {
    department: DepartmentRecord | null;
    errors: string[];
} {
    const errors: string[] = [];
    if (!isObject(input))
        return { department: null, errors: ['a department must be an object'] };
    for (const key of Object.keys(input))
        if (!(DEPARTMENT_KEYS as readonly string[]).includes(key))
            errors.push(`unknown field "${key}"`);

    const name = textOf(input, 'name', errors);
    const id = textOf(input, 'id', errors) || departmentId(name);
    const state = textOf(input, 'state', errors).toUpperCase();
    const website = textOf(input, 'website', errors);

    if (!name) errors.push('name is empty');
    else if (id !== departmentId(name))
        errors.push(
            `id "${id}" must be "${departmentId(name)}", made from the name`
        );
    if (name && !departmentId(name))
        errors.push(`name "${name}" needs letters or numbers in it`);
    if (state && !isStateCode(state))
        errors.push(`state "${state}" must be a two-letter code, like OH`);
    if (website && !isHttpUrl(website))
        errors.push(`website isn't a web address`);

    let about: DepartmentRecord['about'];
    if (input.about !== undefined && input.about !== null) {
        if (!isObject(input.about)) errors.push('about must be an object');
        else {
            const a = {
                text: textOf(input.about, 'text', errors, 'about.'),
                url: textOf(input.about, 'url', errors, 'about.'),
                source: textOf(input.about, 'source', errors, 'about.'),
            };
            if (a.text || a.url || a.source) {
                if (!a.text)
                    errors.push('about is empty but its source is set');
                if (!a.url)
                    errors.push(
                        'about has no url (every claim needs a source)'
                    );
                else if (!isHttpUrl(a.url))
                    errors.push(`about.url isn't a web address`);
                else about = { ...a, source: a.source || siteOf(a.url) };
            }
        }
    }

    const links: DepartmentLink[] = [];
    const rawLinks = input.links ?? [];
    if (!Array.isArray(rawLinks)) errors.push('links must be a list');
    else
        rawLinks.forEach((v: unknown, i) => {
            const at = `links[${i}]`;
            if (!isObject(v)) return errors.push(`${at} must be an object`);
            const problems: string[] = [];
            const link = {
                type: textOf(v, 'type', problems),
                url: textOf(v, 'url', problems),
                title: textOf(v, 'title', problems),
                date: textOf(v, 'date', problems),
            };
            const validUrl = isHttpUrl(link.url);
            if (!validUrl) problems.push(`url isn't a web address`);
            if (!Object.hasOwn(DEPARTMENT_LINK_TYPES, link.type))
                problems.push(
                    `type "${link.type}" must be one of: ${Object.keys(DEPARTMENT_LINK_TYPES).join(', ')}`
                );
            else if (validUrl) {
                const hosts: readonly string[] =
                    DEPARTMENT_LINK_TYPES[link.type as DepartmentLinkType]
                        .hosts;
                const site = siteOf(link.url);
                if (
                    hosts.length > 0 &&
                    !hosts.some((h) => site === h || site.endsWith(`.${h}`))
                )
                    problems.push(`a ${link.type} link must be on ${hosts[0]}`);
            }
            if (link.type === 'news') {
                if (!link.title) problems.push('title is empty (the headline)');
                if (!isRealDate(link.date))
                    problems.push(
                        `date "${link.date}" must be a real date written YYYY-MM-DD`
                    );
            } else if (link.date) problems.push('date is only for news');
            if (
                validUrl &&
                [website, ...links.map((l) => l.url)].some(
                    (u) => u && linkKey(u) === linkKey(link.url)
                )
            )
                problems.push(`${link.url} is listed twice`);
            errors.push(...problems.map((p) => `${at}: ${p}`));
            if (problems.length === 0)
                links.push({ ...link, type: link.type as DepartmentLinkType });
        });

    if (errors.length > 0) return { department: null, errors };

    const order = Object.keys(DEPARTMENT_LINK_TYPES);
    links.sort(
        (a, b) =>
            order.indexOf(a.type) - order.indexOf(b.type) ||
            b.date.localeCompare(a.date)
    );
    const department: DepartmentRecord = {
        id,
        name,
        state: state as StateCode | '',
        city: textOf(input, 'city', errors),
        website,
        links,
    };
    if (about) department.about = about;
    return { department, errors };
}

/**
 * Departments whose names differ but share an address ("St. Anthony PD" and "St Anthony PD"):
 * they'd silently share a page, so one spelling must be used. Returns the problems.
 */
export function spellingConflicts(names: Iterable<string>): string[] {
    const errors: string[] = [];
    const spelling = new Map<string, string>();
    for (const name of new Set(names)) {
        const id = departmentId(name);
        const other = spelling.get(id);
        if (other)
            errors.push(
                `one department is spelled two ways: "${other}" and "${name}". Use one`
            );
        else spelling.set(id, name);
    }
    return errors;
}
