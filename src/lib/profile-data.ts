// What a profile is, and the checks every profile passes before it's stored in Firestore: the
// draft script (scripts/draft-add.ts), the migration and the admin dashboard's editor all use
// validateProfile(), so a profile of a real person never goes out half-checked.
// Pure and dependency-free. Node runs this file directly, so use only erasable TypeScript (no enums
// or namespaces).

/** The roles. The role is also the URL: /police/<id>. */
export const ROLES = {
    police: { label: 'Police', singular: 'police officer' },
    judges: { label: 'Judges', singular: 'judge' },
    prosecutors: { label: 'Prosecutors', singular: 'prosecutor' },
    politicians: { label: 'Politicians', singular: 'politician' },
} as const;

export type Role = keyof typeof ROLES;

export const isRole = (value: string): value is Role =>
    Object.hasOwn(ROLES, value);

/** Kinds of media: a media item's `type`. */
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
 * they don't clearly allow reuse here. The value goes in a photo's `license`.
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

/** Where someone stands now: `status.value`. */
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

/** Kinds of timeline events: an event's `type`. */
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
    /** Role-specific facts, such as a politician's party. */
    details: { label: string; value: string }[];
    /** The day the profile joined Fedbook, YYYY-MM-DD. Picks the newest ones for the home page. */
    added?: string;
    /** File name in public/profiles/, or empty for the default photo. */
    image: string;
    /** Oldest first. */
    events: TimelineEvent[];
    /** Newest first. */
    sources: Source[];
    /** Photos, videos, articles and posts. Newest first; undated photos last. */
    media: MediaItem[];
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

/** "$1,500,000", "1500000" or 1500000 → 1500000. Undefined when empty; NaN when it isn't a whole amount. */
function parseAmount(value: unknown): number | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'number')
        return Number.isInteger(value) && value >= 0 ? value : NaN;
    if (typeof value !== 'string') return NaN;
    const digits = value.replace(/[$,\s]/g, '');
    return /^\d+$/.test(digits) ? Number(digits) : NaN;
}

const list = (o: object) => Object.keys(o).join(', ');

/** The site a link points to, without "www.". */
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

/** Keys a stored profile may have. Anything else is a typo and is refused. */
const PROFILE_KEYS = [
    'id',
    'role',
    'name',
    'title',
    'department',
    'departmentUrl',
    'state',
    'city',
    'keywords',
    'summary',
    'status',
    'district',
    'districtUrl',
    'details',
    'added',
    'image',
    'events',
    'sources',
    'media',
] as const;

/** A headshot in public/profiles/, named after the id: jane-doe.jpg. */
const IMAGE_FILE = /^[a-z0-9]+(-[a-z0-9]+)*\.(jpg|jpeg|png|webp)$/;

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reads text fields, trimmed, and notes any that aren't text. */
function reader(errors: string[], at: string) {
    return (object: Loose, key: string): string => {
        const value = object[key];
        if (value === undefined || value === null) return '';
        if (typeof value !== 'string') {
            errors.push(`${at}${key} must be text`);
            return '';
        }
        return value.trim();
    };
}

/** A list field: missing means empty, anything but a list is an error. */
function listOf(object: Loose, key: string, errors: string[]): unknown[] {
    const value = object[key];
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) {
        errors.push(`${key} must be a list`);
        return [];
    }
    return value;
}

export interface ValidateOptions {
    /**
     * The size in bytes of a file in public/profiles/media/, or undefined when it's missing.
     * Leave out where the files can't be seen (the admin dashboard in a browser).
     */
    mediaFileSize?: (file: string) => number | undefined;
}

/**
 * Checks a profile and returns it tidied: text trimmed, the state upper-cased, a summary's and an
 * article's source filled from the link, and events, sources and media sorted. Any error means it
 * mustn't be stored: a profile of a real person must not go out half-checked. `profile` is null
 * when there are errors.
 *
 * The checks are the ones the CSV build made until 2026-12-20: every claim (summary, status,
 * district, event) needs its link, a profile needs at least one source, photos need a reuse
 * license, credit and alt text, and the same link can't be listed twice.
 */
export function validateProfile(
    input: unknown,
    options: ValidateOptions = {}
): { profile: ProfileRecord | null; errors: string[] } {
    const errors: string[] = [];
    if (!isObject(input))
        return { profile: null, errors: ['a profile must be an object'] };
    const text = reader(errors, '');

    for (const key of Object.keys(input))
        if (!(PROFILE_KEYS as readonly string[]).includes(key))
            errors.push(`unknown field "${key}"`);

    const id = text(input, 'id');
    const role = text(input, 'role');
    const state = text(input, 'state').toUpperCase();
    const departmentUrl = text(input, 'departmentUrl');
    const district = text(input, 'district');
    const districtUrl = text(input, 'districtUrl');
    const added = text(input, 'added');
    const image = text(input, 'image');

    if (!ID.test(id))
        errors.push(
            `id "${id}" must be lowercase words joined by hyphens, like jane-doe`
        );
    if (!isRole(role))
        errors.push(`role "${role}" must be one of: ${list(ROLES)}`);
    for (const key of ['name', 'title', 'department'])
        if (!text(input, key)) errors.push(`${key} is empty`);
    if (departmentUrl && !isHttpUrl(departmentUrl))
        errors.push(`departmentUrl isn't a web address`);
    if (state && !isStateCode(state))
        errors.push(`state "${state}" must be a two-letter code, like OH`);
    if (district && !districtUrl)
        errors.push('district has no districtUrl (every claim needs a source)');
    if (districtUrl && !isHttpUrl(districtUrl))
        errors.push(`districtUrl isn't a web address`);
    if (districtUrl && !district)
        errors.push('districtUrl is set but district is empty');
    if (!isRealDate(added))
        errors.push(
            `added "${added}" must be a real date written YYYY-MM-DD (the day the profile joined)`
        );
    if (image && !IMAGE_FILE.test(image))
        errors.push(
            `image "${image}" must be a lowercase .jpg, .png or .webp name in public/profiles/, like jane-doe.jpg`
        );

    const keywords: string[] = [];
    for (const k of listOf(input, 'keywords', errors)) {
        if (typeof k !== 'string') errors.push('keywords must be text');
        else if (k.trim()) keywords.push(k.trim());
    }

    let summary: ProfileRecord['summary'];
    if (input.summary !== undefined && input.summary !== null) {
        if (!isObject(input.summary)) errors.push('summary must be an object');
        else {
            const t = reader(errors, 'summary.');
            const s = {
                text: t(input.summary, 'text'),
                url: t(input.summary, 'url'),
                source: t(input.summary, 'source'),
            };
            if (s.text || s.url || s.source) {
                if (!s.text)
                    errors.push('summary.url is set but summary is empty');
                if (!s.url)
                    errors.push(
                        'summary has no url (every claim needs a source)'
                    );
                else if (!isHttpUrl(s.url))
                    errors.push(`summary.url isn't a web address`);
                else summary = { ...s, source: s.source || hostOf(s.url) };
            }
        }
    }

    let status: ProfileRecord['status'];
    if (input.status !== undefined && input.status !== null) {
        if (!isObject(input.status)) errors.push('status must be an object');
        else {
            const t = reader(errors, 'status.');
            const s = {
                value: t(input.status, 'value'),
                date: t(input.status, 'date'),
                url: t(input.status, 'url'),
            };
            if (s.value || s.date || s.url) {
                if (!Object.hasOwn(STATUSES, s.value))
                    errors.push(
                        `status "${s.value}" must be one of: ${list(STATUSES)}`
                    );
                if (!isRealDate(s.date))
                    errors.push(
                        `status.date "${s.date}" must be a real date written YYYY-MM-DD`
                    );
                if (!isHttpUrl(s.url))
                    errors.push(
                        'status needs a url (every claim needs a source)'
                    );
                status = { ...s, value: s.value as Status };
            }
        }
    }

    const details: ProfileRecord['details'] = [];
    listOf(input, 'details', errors).forEach((d, i) => {
        if (!isObject(d)) return errors.push(`details[${i}] must be an object`);
        const t = reader(errors, `details[${i}].`);
        const label = t(d, 'label');
        const value = t(d, 'value');
        if (!value) return; // An empty detail isn't shown, as with an empty cell.
        if (!label) errors.push(`details[${i}]: label is empty`);
        details.push({ label, value });
    });

    const sources: Source[] = [];
    listOf(input, 'sources', errors).forEach((v, i) => {
        const at = `sources[${i}]`;
        if (!isObject(v)) return errors.push(`${at} must be an object`);
        const t = reader(errors, `${at}.`);
        const s = {
            url: t(v, 'url'),
            title: t(v, 'title'),
            date: t(v, 'date'),
        };
        const problems: string[] = [];
        if (!isHttpUrl(s.url)) problems.push(`url isn't a web address`);
        if (!s.title) problems.push('title is empty');
        if (!isRealDate(s.date))
            problems.push(
                `date "${s.date}" must be a real date written YYYY-MM-DD`
            );
        if (sources.some((o) => o.url === s.url))
            problems.push(`${s.url} is listed twice`);
        errors.push(...problems.map((p) => `${at}: ${p}`));
        if (problems.length === 0) sources.push(s);
    });

    const events: TimelineEvent[] = [];
    listOf(input, 'events', errors).forEach((v, i) => {
        const at = `events[${i}]`;
        if (!isObject(v)) return errors.push(`${at} must be an object`);
        const t = reader(errors, `${at}.`);
        const e = {
            date: t(v, 'date'),
            type: t(v, 'type'),
            description: t(v, 'description'),
            url: t(v, 'url'),
        };
        const amount = parseAmount(v.amount);
        const problems: string[] = [];
        if (!isRealDate(e.date))
            problems.push(
                `date "${e.date}" must be a real date written YYYY-MM-DD`
            );
        if (!Object.hasOwn(EVENT_TYPES, e.type))
            problems.push(
                `type "${e.type}" must be one of: ${list(EVENT_TYPES)}`
            );
        if (!e.description) problems.push('description is empty');
        if (!isHttpUrl(e.url))
            problems.push('url is missing (every event needs a source)');
        if (Number.isNaN(amount))
            problems.push(
                `amount "${String(v.amount)}" must be whole dollars, like 1500000`
            );
        errors.push(...problems.map((p) => `${at}: ${p}`));
        if (problems.length > 0) return;
        const event: TimelineEvent = { ...e, type: e.type as EventType };
        if (amount !== undefined) event.amount = amount;
        events.push(event);
    });

    const media: MediaItem[] = [];
    listOf(input, 'media', errors).forEach((v, i) => {
        const at = `media[${i}]`;
        if (!isObject(v)) return errors.push(`${at} must be an object`);
        const problems: string[] = [];
        const item = readMedia(v, problems, options.mediaFileSize);
        if (
            item &&
            media.some((m) => m.url === item.url && m.type === item.type)
        )
            problems.push(`${item.url} is listed twice`);
        errors.push(...problems.map((p) => `${at}: ${p}`));
        if (item && problems.length === 0) media.push(item);
    });

    if (!summary && sources.length === 0 && events.length === 0)
        errors.push(
            'has no summary, source or event (every profile needs a source)'
        );

    if (errors.length > 0) return { profile: null, errors };

    media.sort(newestFirst);
    sources.sort((a, b) => b.date.localeCompare(a.date));
    events.sort((a, b) => a.date.localeCompare(b.date));

    const profile: ProfileRecord = {
        id,
        role: role as Role,
        name: text(input, 'name'),
        title: text(input, 'title'),
        department: text(input, 'department'),
        departmentUrl,
        state: state as StateCode | '',
        city: text(input, 'city'),
        keywords,
        district,
        districtUrl,
        details,
        added,
        image,
        events,
        sources,
        media,
    };
    if (summary) profile.summary = summary;
    if (status) profile.status = status;
    return { profile, errors };
}

/** Newest first, keeping the given order for ties; undated items go last. */
function newestFirst(a: MediaItem, b: MediaItem): number {
    if (!a.date || !b.date) return a.date ? -1 : b.date ? 1 : 0;
    return b.date.localeCompare(a.date);
}

/** Checks one media item and returns it tidied, adding its problems to `problems`. */
function readMedia(
    v: Loose,
    problems: string[],
    fileSize?: (file: string) => number | undefined
): MediaItem | undefined {
    const t = reader(problems, '');
    const type = t(v, 'type') as MediaType;
    const url = t(v, 'url');
    const date = t(v, 'date');
    const title = t(v, 'title');
    const source = t(v, 'source');
    const file = t(v, 'file');
    const text = t(v, 'text');
    const licenseUrl = t(v, 'licenseUrl');

    if (!Object.hasOwn(MEDIA_TYPES, type)) {
        problems.push(`type "${type}" must be one of: ${list(MEDIA_TYPES)}`);
        return undefined;
    }
    if (!isHttpUrl(url)) problems.push(`url isn't a web address`);
    if (date ? !isRealDate(date) : type !== 'photo')
        problems.push(`date "${date}" must be a real date written YYYY-MM-DD`);
    if (file && type !== 'photo') problems.push('file is only for photos');
    if (text && type !== 'tweet')
        problems.push('text is only for posts (type tweet)');
    if (licenseUrl && !isHttpUrl(licenseUrl))
        problems.push(`licenseUrl isn't a web address`);

    if (type === 'photo') {
        const licenseName = t(v, 'license');
        const credit = t(v, 'credit');
        const alt = t(v, 'alt');
        if (!PHOTO_FILE.test(file))
            problems.push(
                `file "${file}" must be a lowercase .jpg, .png or .webp name in ${MEDIA_DIR}/, like jane-doe-2020.jpg`
            );
        else if (fileSize) {
            const size = fileSize(file);
            if (size === undefined)
                problems.push(`${MEDIA_DIR}/${file} doesn't exist`);
            else if (size > MAX_PHOTO_BYTES)
                problems.push(
                    `${MEDIA_DIR}/${file} is ${Math.round(size / 1000)} KB; resize it to ${MAX_PHOTO_BYTES / 1000} KB or less`
                );
        }
        if (!Object.hasOwn(PHOTO_LICENSES, licenseName))
            problems.push(
                `license "${licenseName}" must be one that allows reuse: ${list(PHOTO_LICENSES)}`
            );
        else if (
            PHOTO_LICENSES[licenseName as PhotoLicense].creativeCommons &&
            !licenseUrl
        )
            problems.push(
                'licenseUrl is required for a Creative Commons license'
            );
        if (!credit)
            problems.push('credit is empty (every photo needs a credit)');
        if (!alt)
            problems.push(
                "alt is empty (describe the photo for people who can't see it)"
            );
        return {
            type,
            file,
            url,
            alt,
            title,
            date,
            source,
            credit,
            license: licenseName as PhotoLicense,
            licenseUrl,
        };
    }
    if (type === 'youtube') {
        const videoId = youTubeId(url);
        if (!videoId) problems.push(`url isn't a YouTube video link`);
        if (!title) problems.push('title is empty (it names the video player)');
        return { type, url, videoId: videoId ?? '', title, date, source };
    }
    if (type === 'article') {
        if (!title) problems.push('title is empty');
        return {
            type,
            url,
            title,
            date,
            source: source || (isHttpUrl(url) ? hostOf(url) : ''),
        };
    }
    const handle = postHandle(url);
    if (!handle)
        problems.push(
            `url must link to one post, like https://x.com/account/status/123`
        );
    return {
        type: 'tweet',
        url,
        source: source || (handle ? `@${handle}` : ''),
        date,
        text,
        title,
    };
}
