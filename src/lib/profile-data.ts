// Turns the hand-edited CSVs in data/ into the profiles the app reads (src/data/profiles.json).
// Pure and dependency-free: scripts/build-data.ts does the file reading and writing.
// Node runs this file directly, so use only erasable TypeScript (no enums or namespaces).

/** One CSV file per role. The file name is also the URL: /police/<id>. */
export const ROLES = {
    police: { label: 'Police', singular: 'police officer' },
    judges: { label: 'Judges', singular: 'judge' },
    prosecutors: { label: 'Prosecutors', singular: 'prosecutor' },
    politicians: { label: 'Politicians', singular: 'politician' },
} as const;

export type Role = keyof typeof ROLES;

export const isRole = (value: string): value is Role =>
    Object.hasOwn(ROLES, value);

/** Columns every role file has. Any other column becomes a detail on the profile. */
export const CORE_COLUMNS = [
    'id',
    'name',
    'title',
    'department',
    'department_url',
    'state',
    'city',
    'keywords',
    'summary',
    'summary_url',
    'summary_source',
    'status',
    'status_date',
    'status_url',
] as const;

/**
 * Optional columns with their own place on the profile instead of a generic detail. police.csv
 * has district: the precinct, district or division, with the source that states it. Every file has
 * `added`: the day the profile joined Fedbook, which picks the newest ones for the home page.
 */
export const OPTIONAL_COLUMNS = ['district', 'district_url', 'added'] as const;

export const SOURCE_COLUMNS = ['profile_id', 'url', 'title', 'date'] as const;

/** data/media.csv: photos, YouTube videos, articles and posts shown on a profile. */
export const MEDIA_COLUMNS = [
    'profile_id',
    'type',
    'url',
    'file',
    'title',
    'date',
    'source',
    'credit',
    'license',
    'license_url',
    'alt',
    'text',
] as const;

/** Kinds of media. The value goes in media.csv's `type` column. */
export const MEDIA_TYPES = {
    photo: 'Photo',
    youtube: 'YouTube video',
    article: 'Article',
    tweet: 'Post on X',
} as const;

export type MediaType = keyof typeof MEDIA_TYPES;

/**
 * Licenses that let Fedbook show a photo. Public domain (such as official US government
 * portraits) or Creative Commons with attribution. No NonCommercial or NoDerivatives licenses:
 * they don't clearly allow reuse here. The value goes in media.csv's `license` column.
 *
 * `video-still` is the one exception, and not a license: a single credited frame from a public
 * video of the event the profile is about, linked to the video. Jade approves each one.
 */
export const PHOTO_LICENSES = {
    'public-domain': { label: 'Public domain', creativeCommons: false },
    'cc0-1.0': { label: 'CC0 1.0', creativeCommons: true },
    'cc-by-2.0': { label: 'CC BY 2.0', creativeCommons: true },
    'cc-by-2.5': { label: 'CC BY 2.5', creativeCommons: true },
    'cc-by-3.0': { label: 'CC BY 3.0', creativeCommons: true },
    'cc-by-4.0': { label: 'CC BY 4.0', creativeCommons: true },
    'cc-by-sa-2.0': { label: 'CC BY-SA 2.0', creativeCommons: true },
    'cc-by-sa-2.5': { label: 'CC BY-SA 2.5', creativeCommons: true },
    'cc-by-sa-3.0': { label: 'CC BY-SA 3.0', creativeCommons: true },
    'cc-by-sa-4.0': { label: 'CC BY-SA 4.0', creativeCommons: true },
    'video-still': { label: 'Still from video', creativeCommons: false },
} as const;

export type PhotoLicense = keyof typeof PHOTO_LICENSES;

/** Photos live in public/profiles/media/. Bigger files are refused: resize them first. */
export const MEDIA_DIR = 'public/profiles/media';
export const MAX_PHOTO_BYTES = 600_000;
const PHOTO_FILE = /^[a-z0-9]+(-[a-z0-9]+)*\.(jpg|jpeg|png|webp)$/;

export const EVENT_COLUMNS = [
    'profile_id',
    'date',
    'type',
    'description',
    'url',
    'amount',
] as const;

/** Where someone stands now. The value goes in the `status` column. */
export const STATUSES = {
    active: 'Active',
    suspended: 'Suspended',
    fired: 'Fired',
    resigned: 'Resigned',
    retired: 'Retired',
    charged: 'Charged',
    convicted: 'Convicted',
    acquitted: 'Acquitted',
    pardoned: 'Pardoned',
    cleared: 'Cleared',
    'left-office': 'Left office',
} as const;

export type Status = keyof typeof STATUSES;

/** Kinds of timeline events. The value goes in events.csv's `type` column. */
export const EVENT_TYPES = {
    incident: 'Incident',
    investigation: 'Investigation',
    charged: 'Charged',
    indicted: 'Indicted',
    'pleaded-guilty': 'Pleaded guilty',
    'pleaded-no-contest': 'Pleaded no contest',
    convicted: 'Convicted',
    acquitted: 'Acquitted',
    'charges-dropped': 'Charges dropped',
    mistrial: 'Mistrial',
    sentenced: 'Sentenced',
    appeal: 'Appeal',
    parole: 'Parole granted',
    released: 'Released',
    clemency: 'Clemency',
    pardoned: 'Pardoned',
    suspended: 'Suspended',
    fired: 'Fired',
    resigned: 'Resigned',
    retired: 'Retired',
    reinstated: 'Reinstated',
    rehired: 'Rehired',
    cleared: 'Cleared',
    lawsuit: 'Lawsuit',
    settlement: 'Settlement',
    appointed: 'Appointed',
    elected: 'Elected',
    other: 'Other',
} as const;

export type EventType = keyof typeof EVENT_TYPES;

/** US states, DC and territories, by postal code. */
export const STATES = {
    AL: 'Alabama',
    AK: 'Alaska',
    AZ: 'Arizona',
    AR: 'Arkansas',
    CA: 'California',
    CO: 'Colorado',
    CT: 'Connecticut',
    DE: 'Delaware',
    DC: 'District of Columbia',
    FL: 'Florida',
    GA: 'Georgia',
    HI: 'Hawaii',
    ID: 'Idaho',
    IL: 'Illinois',
    IN: 'Indiana',
    IA: 'Iowa',
    KS: 'Kansas',
    KY: 'Kentucky',
    LA: 'Louisiana',
    ME: 'Maine',
    MD: 'Maryland',
    MA: 'Massachusetts',
    MI: 'Michigan',
    MN: 'Minnesota',
    MS: 'Mississippi',
    MO: 'Missouri',
    MT: 'Montana',
    NE: 'Nebraska',
    NV: 'Nevada',
    NH: 'New Hampshire',
    NJ: 'New Jersey',
    NM: 'New Mexico',
    NY: 'New York',
    NC: 'North Carolina',
    ND: 'North Dakota',
    OH: 'Ohio',
    OK: 'Oklahoma',
    OR: 'Oregon',
    PA: 'Pennsylvania',
    RI: 'Rhode Island',
    SC: 'South Carolina',
    SD: 'South Dakota',
    TN: 'Tennessee',
    TX: 'Texas',
    UT: 'Utah',
    VT: 'Vermont',
    VA: 'Virginia',
    WA: 'Washington',
    WV: 'West Virginia',
    WI: 'Wisconsin',
    WY: 'Wyoming',
    AS: 'American Samoa',
    GU: 'Guam',
    MP: 'Northern Mariana Islands',
    PR: 'Puerto Rico',
    VI: 'U.S. Virgin Islands',
} as const;

export type StateCode = keyof typeof STATES;

export const isStateCode = (value: string): value is StateCode =>
    Object.hasOwn(STATES, value);

export interface Source {
    url: string;
    title: string;
    /** YYYY-MM-DD. */
    date: string;
}

export interface TimelineEvent {
    /** YYYY-MM-DD. */
    date: string;
    type: EventType;
    description: string;
    url: string;
    /** Whole US dollars, such as a settlement. */
    amount?: number;
}

export interface PhotoMedia {
    type: 'photo';
    /** File name in public/profiles/media/. */
    file: string;
    /** The page the photo and its license are published on, such as Wikimedia Commons. */
    url: string;
    alt: string;
    /** Caption, or empty. */
    title: string;
    /** YYYY-MM-DD, or empty when unknown. */
    date: string;
    source: string;
    credit: string;
    license: PhotoLicense;
    /** The license's deed, or empty for public domain. */
    licenseUrl: string;
}

export interface VideoMedia {
    type: 'youtube';
    url: string;
    /** The 11-character YouTube id, from the url. */
    videoId: string;
    title: string;
    date: string;
    /** The channel, or empty. */
    source: string;
}

export interface ArticleMedia {
    type: 'article';
    url: string;
    title: string;
    date: string;
    /** The publisher. Defaults to the site's address. */
    source: string;
}

export interface PostMedia {
    type: 'tweet';
    url: string;
    /** The account, like @CityOfSpringfield. Defaults to the handle in the url. */
    source: string;
    date: string;
    /** The post's words, quoted exactly, or empty. */
    text: string;
    /** A short label, or empty. */
    title: string;
}

export type MediaItem = PhotoMedia | VideoMedia | ArticleMedia | PostMedia;

export interface ProfileRecord {
    id: string;
    role: Role;
    name: string;
    title: string;
    department: string;
    departmentUrl: string;
    /** Postal code, or empty. */
    state: StateCode | '';
    /** City or county the department serves, or empty. */
    city: string;
    keywords: string[];
    /** A summary and where it came from. Never present without its link. */
    summary?: { text: string; url: string; source: string };
    /** Where they stand now, as of a date, with its source. */
    status?: { value: Status; date: string; url: string };
    /** Precinct, district or division, such as "Third Precinct", or empty. */
    district: string;
    /** The source that states the district, or empty when there's none. */
    districtUrl: string;
    /** Role-specific columns, such as a politician's party. */
    details: { label: string; value: string }[];
    /** The day the profile joined Fedbook, YYYY-MM-DD. Missing from copies stored before 2026-12-14. */
    added?: string;
    /** File name in public/profiles/, or empty for the default photo. */
    image: string;
    /** Oldest first. */
    events: TimelineEvent[];
    /** Newest first. */
    sources: Source[];
    /** Photos, videos, articles and posts from media.csv. Newest first; undated photos last. */
    media: MediaItem[];
}

/**
 * Parses CSV as spreadsheets export it (RFC 4180): quoted fields may hold commas, quotes ("")
 * and line breaks. Handles a byte-order mark and CRLF. Returns rows of raw strings.
 */
export function parseCsv(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let quoted = false;
    const s = text.replace(/^﻿/, '');

    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (quoted) {
            if (c === '"' && s[i + 1] === '"') {
                field += '"';
                i++;
            } else if (c === '"') {
                quoted = false;
            } else {
                field += c;
            }
        } else if (c === '"') {
            quoted = true;
        } else if (c === ',') {
            row.push(field);
            field = '';
        } else if (c === '\n' || c === '\r') {
            if (c === '\r' && s[i + 1] === '\n') i++;
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        } else {
            field += c;
        }
    }
    if (field !== '' || row.length > 0) {
        row.push(field);
        rows.push(row);
    }
    // Skip blank lines, including the ones spreadsheets leave as a row of empty cells.
    return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

/** Rows as objects keyed by the header, with values trimmed. Line numbers count the header as 1. */
export function readTable(text: string): {
    header: string[];
    rows: { line: number; values: Record<string, string> }[];
} {
    const [header = [], ...body] = parseCsv(text);
    const names = header.map((h) => h.trim());
    return {
        header: names,
        rows: body.map((cells, i) => ({
            line: i + 2,
            values: Object.fromEntries(
                names.map((n, j) => [n, (cells[j] ?? '').trim()])
            ),
        })),
    };
}

// At least one hyphen, so an id never looks like a state code in /police/<state>.
const ID = /^[a-z0-9]+(-[a-z0-9]+)+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isHttpUrl(value: string): boolean {
    try {
        const u = new URL(value);
        return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
        return false;
    }
}

/** The YouTube id from a watch, youtu.be, shorts, live or embed URL, or null for any other link. */
export function youTubeId(url: string): string | null {
    let u: URL;
    try {
        u = new URL(url);
    } catch {
        return null;
    }
    const host = u.hostname.replace(/^(www|m)\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1);
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        const path = u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/);
        id = path ? path[1] : u.searchParams.get('v');
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/** The account in an X or Twitter post link (https://x.com/<handle>/status/<id>), or null. */
export function postHandle(url: string): string | null {
    try {
        const u = new URL(url);
        const host = u.hostname.replace(/^(www|mobile)\./, '');
        if (host !== 'x.com' && host !== 'twitter.com') return null;
        const m = u.pathname.match(/^\/(\w{1,15})\/status\/\d+\/?$/);
        return m ? m[1] : null;
    } catch {
        return null;
    }
}

export function isRealDate(value: string): boolean {
    if (!ISO_DATE.test(value)) return false;
    const d = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

/** "appointed_by" → "Appointed by". */
export function columnLabel(column: string): string {
    const words = column.trim().replace(/_/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "$1,500,000" or "1500000" → 1500000. Undefined when empty; NaN when it isn't a whole amount. */
function parseAmount(value: string): number | undefined {
    if (!value) return undefined;
    const digits = value.replace(/[$,\s]/g, '');
    return /^\d+$/.test(digits) ? Number(digits) : NaN;
}

const list = (o: object) => Object.keys(o).join(', ');

export interface BuildInput {
    /** Contents of each role file that exists. */
    roles: Partial<Record<Role, string>>;
    /** Contents of data/sources.csv. */
    sources: string;
    /** Contents of data/events.csv. */
    events: string;
    /** Contents of data/media.csv, if it exists. */
    media?: string;
    /** The size in bytes of a file in public/profiles/media/, or undefined when it's missing. */
    mediaFileSize?: (file: string) => number | undefined;
    /** The photo file name in public/profiles/ for an id, or '' when there isn't one. */
    imageFor: (id: string) => string;
}

/**
 * Checks every row and builds the profiles. Any error means nothing should be written: a profile
 * of a real person must not go out half-checked.
 */
export function buildProfiles(input: BuildInput): {
    profiles: ProfileRecord[];
    errors: string[];
} {
    const errors: string[] = [];
    const profiles: ProfileRecord[] = [];
    const byId = new Map<string, ProfileRecord>();
    /** Ids whose own row failed, so their sources and events don't pile on more errors. */
    const rejected = new Set<string>();

    for (const role of Object.keys(ROLES) as Role[]) {
        const text = input.roles[role];
        if (text === undefined) continue;
        const file = `data/${role}.csv`;
        const { header, rows } = readTable(text);

        const missing = CORE_COLUMNS.filter((c) => !header.includes(c));
        if (missing.length > 0) {
            errors.push(`${file}: missing column(s) ${missing.join(', ')}`);
            continue;
        }
        const known: readonly string[] = [...CORE_COLUMNS, ...OPTIONAL_COLUMNS];
        const extra = header.filter((h) => h && !known.includes(h));

        for (const { line, values: v } of rows) {
            const at = `${file} line ${line}`;
            const problems: string[] = [];
            const state = v.state.toUpperCase();

            if (!ID.test(v.id))
                problems.push(
                    `id "${v.id}" must be lowercase words joined by hyphens, like jane-doe`
                );
            else if (byId.has(v.id) || rejected.has(v.id))
                problems.push(`id "${v.id}" is already used`);
            for (const col of ['name', 'title', 'department'] as const)
                if (!v[col]) problems.push(`${col} is empty`);
            if (v.department_url && !isHttpUrl(v.department_url))
                problems.push(`department_url isn't a web address`);
            if (state && !isStateCode(state))
                problems.push(
                    `state "${v.state}" must be a two-letter code, like OH`
                );
            const district = v.district ?? '';
            const districtUrl = v.district_url ?? '';
            if (district && !districtUrl)
                problems.push(
                    'district has no district_url (every claim needs a source)'
                );
            if (districtUrl && !isHttpUrl(districtUrl))
                problems.push(`district_url isn't a web address`);
            if (districtUrl && !district)
                problems.push('district_url is set but district is empty');
            if (v.summary && !v.summary_url)
                problems.push(
                    'summary has no summary_url (every claim needs a source)'
                );
            if (v.summary_url && !isHttpUrl(v.summary_url))
                problems.push(`summary_url isn't a web address`);
            if (v.summary_url && !v.summary)
                problems.push('summary_url is set but summary is empty');
            if (header.includes('added') && !isRealDate(v.added))
                problems.push(
                    `added "${v.added}" must be a real date written YYYY-MM-DD (the day you add the profile)`
                );
            if (v.status || v.status_date || v.status_url) {
                if (!Object.hasOwn(STATUSES, v.status))
                    problems.push(
                        `status "${v.status}" must be one of: ${list(STATUSES)}`
                    );
                if (!isRealDate(v.status_date))
                    problems.push(
                        `status_date "${v.status_date}" must be a real date written YYYY-MM-DD`
                    );
                if (!isHttpUrl(v.status_url))
                    problems.push(
                        'status needs a status_url (every claim needs a source)'
                    );
            }

            if (problems.length > 0) {
                if (ID.test(v.id)) rejected.add(v.id);
                errors.push(...problems.map((p) => `${at}: ${p}`));
                continue;
            }

            const profile: ProfileRecord = {
                id: v.id,
                role,
                name: v.name,
                title: v.title,
                department: v.department,
                departmentUrl: v.department_url,
                state: state as StateCode | '',
                city: v.city,
                district,
                districtUrl,
                keywords: v.keywords
                    .split(';')
                    .map((k) => k.trim())
                    .filter(Boolean),
                details: extra
                    .filter((c) => v[c])
                    .map((c) => ({ label: columnLabel(c), value: v[c] })),
                image: input.imageFor(v.id),
                ...(v.added ? { added: v.added } : {}),
                events: [],
                sources: [],
                media: [],
            };
            if (v.summary)
                profile.summary = {
                    text: v.summary,
                    url: v.summary_url,
                    source:
                        v.summary_source ||
                        new URL(v.summary_url).hostname.replace(/^www\./, ''),
                };
            if (v.status)
                profile.status = {
                    value: v.status as Status,
                    date: v.status_date,
                    url: v.status_url,
                };
            byId.set(profile.id, profile);
            profiles.push(profile);
        }
    }

    /** The profile a row belongs to, or an error when there's none. */
    const owner = (id: string, problems: string[]) => {
        const profile = byId.get(id);
        if (!profile && !rejected.has(id))
            problems.push(`no profile has the id "${id}"`);
        return profile;
    };

    const sources = readTable(input.sources);
    const missingSource = SOURCE_COLUMNS.filter(
        (c) => !sources.header.includes(c)
    );
    if (missingSource.length > 0) {
        errors.push(
            `data/sources.csv: missing column(s) ${missingSource.join(', ')}`
        );
    } else {
        for (const { line, values: v } of sources.rows) {
            const problems: string[] = [];
            const profile = owner(v.profile_id, problems);
            if (!isHttpUrl(v.url)) problems.push(`url isn't a web address`);
            if (!v.title) problems.push('title is empty');
            if (!isRealDate(v.date))
                problems.push(
                    `date "${v.date}" must be a real date written YYYY-MM-DD`
                );
            if (profile?.sources.some((s) => s.url === v.url))
                problems.push(`${v.url} is listed twice for ${v.profile_id}`);
            if (problems.length > 0) {
                errors.push(
                    ...problems.map(
                        (p) => `data/sources.csv line ${line}: ${p}`
                    )
                );
                continue;
            }
            profile?.sources.push({ url: v.url, title: v.title, date: v.date });
        }
    }

    const events = readTable(input.events);
    const missingEvent = EVENT_COLUMNS.filter(
        (c) => !events.header.includes(c)
    );
    if (missingEvent.length > 0) {
        errors.push(
            `data/events.csv: missing column(s) ${missingEvent.join(', ')}`
        );
    } else {
        for (const { line, values: v } of events.rows) {
            const problems: string[] = [];
            const profile = owner(v.profile_id, problems);
            const amount = parseAmount(v.amount);
            if (!isRealDate(v.date))
                problems.push(
                    `date "${v.date}" must be a real date written YYYY-MM-DD`
                );
            if (!Object.hasOwn(EVENT_TYPES, v.type))
                problems.push(
                    `type "${v.type}" must be one of: ${list(EVENT_TYPES)}`
                );
            if (!v.description) problems.push('description is empty');
            if (!isHttpUrl(v.url))
                problems.push('url is missing (every event needs a source)');
            if (Number.isNaN(amount))
                problems.push(
                    `amount "${v.amount}" must be whole dollars, like 1500000`
                );
            if (problems.length > 0) {
                errors.push(
                    ...problems.map((p) => `data/events.csv line ${line}: ${p}`)
                );
                continue;
            }
            const event: TimelineEvent = {
                date: v.date,
                type: v.type as EventType,
                description: v.description,
                url: v.url,
            };
            if (amount !== undefined) event.amount = amount;
            profile?.events.push(event);
        }
    }

    if (input.media !== undefined)
        errors.push(...readMedia(input.media, owner, input.mediaFileSize));

    for (const p of profiles) {
        p.media.sort(newestFirst);
        p.sources.sort((a, b) => b.date.localeCompare(a.date));
        p.events.sort((a, b) => a.date.localeCompare(b.date));
        if (!p.summary && p.sources.length === 0 && p.events.length === 0)
            errors.push(
                `${p.id}: has no summary_url and no row in sources.csv or events.csv (every profile needs a source)`
            );
    }

    return { profiles, errors };
}

/** Newest first, keeping the file's order for ties; undated items go last. */
function newestFirst(a: MediaItem, b: MediaItem): number {
    if (!a.date || !b.date) return a.date ? -1 : b.date ? 1 : 0;
    return b.date.localeCompare(a.date);
}

/** Checks data/media.csv and adds each row to its profile. Returns the problems found. */
function readMedia(
    text: string,
    owner: (id: string, problems: string[]) => ProfileRecord | undefined,
    fileSize: (file: string) => number | undefined = () => undefined
): string[] {
    const errors: string[] = [];
    const table = readTable(text);
    const missing = MEDIA_COLUMNS.filter((c) => !table.header.includes(c));
    if (missing.length > 0)
        return [`data/media.csv: missing column(s) ${missing.join(', ')}`];

    for (const { line, values: v } of table.rows) {
        const problems: string[] = [];
        const profile = owner(v.profile_id, problems);
        const type = v.type as MediaType;
        const needsDate = type !== 'photo';

        if (!Object.hasOwn(MEDIA_TYPES, v.type))
            problems.push(
                `type "${v.type}" must be one of: ${list(MEDIA_TYPES)}`
            );
        if (!isHttpUrl(v.url)) problems.push(`url isn't a web address`);
        if (v.date ? !isRealDate(v.date) : needsDate)
            problems.push(
                `date "${v.date}" must be a real date written YYYY-MM-DD`
            );
        if (profile?.media.some((m) => m.url === v.url && m.type === v.type))
            problems.push(`${v.url} is listed twice for ${v.profile_id}`);
        if (v.file && type !== 'photo')
            problems.push('file is only for photos');
        if (v.text && type !== 'tweet')
            problems.push('text is only for posts (type tweet)');
        if (v.license_url && !isHttpUrl(v.license_url))
            problems.push(`license_url isn't a web address`);

        let item: MediaItem | undefined;
        if (type === 'photo') {
            const license = PHOTO_LICENSES[v.license as PhotoLicense];
            if (!PHOTO_FILE.test(v.file))
                problems.push(
                    `file "${v.file}" must be a lowercase .jpg, .png or .webp name in ${MEDIA_DIR}/, like jane-doe-2020.jpg`
                );
            else {
                const size = fileSize(v.file);
                if (size === undefined)
                    problems.push(`${MEDIA_DIR}/${v.file} doesn't exist`);
                else if (size > MAX_PHOTO_BYTES)
                    problems.push(
                        `${MEDIA_DIR}/${v.file} is ${Math.round(size / 1000)} KB; resize it to ${MAX_PHOTO_BYTES / 1000} KB or less`
                    );
            }
            if (!Object.hasOwn(PHOTO_LICENSES, v.license))
                problems.push(
                    `license "${v.license}" must be one that allows reuse: ${list(PHOTO_LICENSES)}`
                );
            else if (license.creativeCommons && !v.license_url)
                problems.push(
                    'license_url is required for a Creative Commons license'
                );
            if (!v.credit)
                problems.push('credit is empty (every photo needs a credit)');
            if (!v.alt)
                problems.push(
                    "alt is empty (describe the photo for people who can't see it)"
                );
            item = {
                type,
                file: v.file,
                url: v.url,
                alt: v.alt,
                title: v.title,
                date: v.date,
                source: v.source,
                credit: v.credit,
                license: v.license as PhotoLicense,
                licenseUrl: v.license_url,
            };
        } else if (type === 'youtube') {
            const videoId = youTubeId(v.url);
            if (!videoId) problems.push(`url isn't a YouTube video link`);
            if (!v.title)
                problems.push('title is empty (it names the video player)');
            item = {
                type,
                url: v.url,
                videoId: videoId ?? '',
                title: v.title,
                date: v.date,
                source: v.source,
            };
        } else if (type === 'article') {
            if (!v.title) problems.push('title is empty');
            item = {
                type,
                url: v.url,
                title: v.title,
                date: v.date,
                source:
                    v.source ||
                    (isHttpUrl(v.url)
                        ? new URL(v.url).hostname.replace(/^www\./, '')
                        : ''),
            };
        } else if (type === 'tweet') {
            const handle = postHandle(v.url);
            if (!handle)
                problems.push(
                    `url must link to one post, like https://x.com/account/status/123`
                );
            item = {
                type,
                url: v.url,
                source: v.source || (handle ? `@${handle}` : ''),
                date: v.date,
                text: v.text,
                title: v.title,
            };
        }

        if (problems.length > 0) {
            errors.push(
                ...problems.map((p) => `data/media.csv line ${line}: ${p}`)
            );
            continue;
        }
        if (item) profile?.media.push(item);
    }
    return errors;
}
