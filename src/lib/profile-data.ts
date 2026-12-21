// What a profile is, and the checks every profile passes before it's stored in Firestore: the
// draft script (scripts/draft-add.ts), the migration and the admin dashboard's editor all use
// validateProfile(), so a profile of a real person never goes out half-checked.
// Pure and dependency-free. Node runs this file directly, so use only erasable TypeScript (no enums
// or namespaces).

/** The roles. The role is also the URL: /police/<id>. */
export const ROLES = {
    police: { label: 'Police', singular: 'police officer', display: 'Police' },
    judges: { label: 'Judges', singular: 'judge', display: 'Judge' },
    prosecutors: {
        label: 'Prosecutors',
        singular: 'prosecutor',
        display: 'Prosecutor',
    },
    politicians: {
        label: 'Politicians',
        singular: 'politician',
        display: 'Politician',
    },
} as const;

export type Role = keyof typeof ROLES;

export const isRole = (value: string): value is Role =>
    Object.hasOwn(ROLES, value);

/**
 * The roles the public site shows: police only for now (Jade, 2026-12-20: "I don't think we
 * should have any other profiles other than police right now. We can do it in the future."). The
 * other roles stay in ROLES, the data and the admin, and return when Jade says so: add them back
 * here. Everything public derives from this list: getProfiles(), the role and profile pages
 * (others are a 404), /find, the filters, the home page, departments and the sitemap.
 */
export const PUBLIC_ROLES: readonly Role[] = ['police'];

export const isPublicRole = (value: string): value is Role =>
    isRole(value) && PUBLIC_ROLES.includes(value);

/**
 * Whether visitors choose between roles: the role filter, the category links on /find and the
 * home page, and the /find/<role> pages. Off while one role is public (Jade, 2026-12-20: "The find
 * page just becomes the find page"); it comes back by itself when PUBLIC_ROLES has two or more.
 */
export const ROLE_CHOICE = PUBLIC_ROLES.length > 1;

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

/**
 * Media photos live in Cloud Storage under profiles/media/ (src/lib/photos.ts; storage.rules).
 * Bigger files are refused: resize them first.
 */
export const MEDIA_DIR = 'profiles/media';
export const MAX_PHOTO_BYTES = 600_000;
const PHOTO_FILE = /^[a-z0-9]+(-[a-z0-9]+)*\.(jpg|jpeg|png|webp)$/;

/**
 * Suggested positions: the rank or office only, never "Former" (Jade, 2026-12-20). `position` is
 * free text, so an office that isn't here (Speaker of the House) is still allowed; the editor
 * offers these, and the migration maps old titles onto them. Grouped by the role they usually go
 * with, most common first.
 */
export const POSITIONS = {
    police: [
        'Officer',
        'Deputy',
        'Trooper',
        'Corporal',
        'Sergeant',
        'Detective',
        'Lieutenant',
        'Captain',
        'Major',
        'Commander',
        'Deputy Chief',
        'Chief',
        'Sheriff',
        'Agent',
    ],
    judges: [
        'Judge',
        'Justice',
        'Acting Justice',
        'Magistrate',
        'U.S. District Judge',
    ],
    prosecutors: [
        'District Attorney',
        'Prosecutor',
        'State Attorney',
        "State's Attorney",
        'Attorney General',
        'U.S. Attorney',
        'U.S. Attorney General',
    ],
    politicians: [
        'President',
        'Governor',
        'Lieutenant Governor',
        'Mayor',
        'U.S. Senator',
        'U.S. Representative',
        'State Senator',
        'State Representative',
        'Secretary',
        'Council Member',
        'County Commissioner',
    ],
} as const satisfies Record<keyof typeof ROLES, readonly string[]>;

/** `employment.employed`: whether they still hold the job, as far as a source says. */
export const EMPLOYED = {
    yes: 'Employed',
    no: 'Not employed',
    unknown: 'Unknown',
} as const;

export type Employed = keyof typeof EMPLOYED;

/** `employment.separation`: how they left. Only with employed "no", and always with a source. */
export const SEPARATIONS = {
    fired: 'Fired',
    resigned: 'Resigned',
    retired: 'Retired',
    discharged: 'Discharged',
    decertified: 'Decertified',
    other: 'Left',
} as const;

export type Separation = keyof typeof SEPARATIONS;

/**
 * `caseStatus.value`: where the legal case about what they're known for stands. Criminal stages,
 * then civil ones. `none` means a source says there's no case; leave caseStatus out when unknown.
 */
export const CASE_STATUSES = {
    none: 'No case',
    'under-investigation': 'Under investigation',
    charged: 'Charged',
    indicted: 'Indicted',
    'pleaded-guilty': 'Pleaded guilty',
    'pleaded-no-contest': 'Pleaded no contest',
    convicted: 'Convicted',
    mistrial: 'Mistrial',
    acquitted: 'Acquitted',
    'charges-dropped': 'Charges dropped',
    cleared: 'Cleared',
    pardoned: 'Pardoned',
    commuted: 'Sentence commuted',
    sued: 'Sued',
    settled: 'Settled',
} as const;

export type CaseStatus = keyof typeof CASE_STATUSES;

/**
 * An event's `harm`: the worst harm to a person (or, for `animal-cruelty`, to an animal; Jade,
 * 2026-12-21) the event's source describes. Set it on the event that describes the conduct
 * (usually the incident), once per incident. The Record score uses it.
 */
export const HARMS = {
    death: 'Death',
    'serious-injury': 'Serious injury (shooting, hospitalization)',
    sexual: 'Sexual violence',
    injury: 'Injury',
    'animal-cruelty': 'Animal cruelty',
    threat: 'Threat or intimidation',
    none: 'No physical harm',
} as const;

export type Harm = keyof typeof HARMS;

/** An event's `kind`: what sort of conduct its source describes. The Record score uses it. */
export const EVENT_KINDS = {
    violence: 'Violence',
    'abuse-of-power': 'Abuse of power (false arrest, abuse in custody)',
    'failure-to-protect':
        'Failure to protect (neglect of duty, failing to intervene or give aid)',
    dishonesty: 'Dishonesty (falsified reports, perjury, cover-up)',
    corruption: 'Corruption (bribery, fraud, theft)',
    other: 'Other',
} as const;

export type EventKind = keyof typeof EVENT_KINDS;

/**
 * An incident's `confirmation`, an optional override for the Record score. By default the score
 * works it out from the incident's own outcomes: the ones linked to it with `incident`, or all of
 * them when the profile has a single incident (established when there's a conviction, plea,
 * sentence, firing, decertification or settlement, or no pending case; alleged when the only
 * outcomes are pending). Set it when that default is wrong for this incident.
 */
export const CONFIRMATIONS = {
    established: 'Established (counts in full)',
    alleged: 'Alleged (counts at half)',
} as const;

export type Confirmation = keyof typeof CONFIRMATIONS;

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
    // Highlighted for exceptional work, community service or another honorable mention (Jade,
    // 2026-12-20), sourced like every event. Adds nothing to the Record score; at a score of 0 it
    // turns the harm bar green ("0 Commended", scoreTone()).
    commendation: 'Commended',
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
    /** The worst harm the source describes, on the event about the conduct. For the Record score. */
    harm?: Harm;
    /** What sort of conduct the source describes. For the Record score. */
    kind?: EventKind;
    /** Overrides whether the Record score counts this incident as established or alleged. */
    confirmation?: Confirmation;
    /**
     * On an outcome (charged, convicted, fired, settlement…): the date of the incident on this
     * profile it belongs to, so the Record score shows it next to that incident and nowhere else.
     * Must match exactly one incident's date. Needed when a profile has several incidents.
     */
    incident?: string;
}

/** An event that describes what the person did: an `incident`, or any event with a harm or kind. */
export const isIncident = (e: { type: string; harm?: string; kind?: string }) =>
    e.type === 'incident' || !!e.harm || !!e.kind;

/** Whether they still hold the job, and how they left, with its source. */
export interface Employment {
    employed: Employed;
    /** How they left. Only when employed is "no", and then `url` is required. */
    separation?: Separation;
    /** YYYY-MM-DD: when they left, or when the source says they're employed. */
    date?: string;
    url?: string;
}

export interface PhotoMedia {
    type: 'photo';
    /** File name in profiles/media/ in Cloud Storage. */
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
    /** The rank or office only, never "Former": Sergeant, Judge, Governor. */
    position: string;
    department: string;
    departmentUrl: string;
    /** Postal code, or empty. */
    state: StateCode | '';
    /** City or county the department serves, or empty. */
    city: string;
    keywords: string[];
    /** A summary and where it came from. Never present without its link. */
    summary?: { text: string; url: string; source: string };
    /** Whether they still hold the job (replaced the old `status`, 2026-12-20). */
    employment: Employment;
    /** Where the legal case stands, as of a date, with its source. Absent when unknown. */
    caseStatus?: { value: CaseStatus; date: string; url: string };
    /** Precinct, district or division, such as "Third Precinct", or empty. */
    district: string;
    /** The source that states the district, or empty when there's none. */
    districtUrl: string;
    /** Role-specific facts, such as a politician's party. */
    details: { label: string; value: string }[];
    /** The day the profile joined Fedbook, YYYY-MM-DD. Picks the newest ones for the home page. */
    added?: string;
    /** File name in profiles/ in Cloud Storage, or empty for the default photo. */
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

/** "Police · Sergeant": the role as one person, then the position, once if they're the same. */
export function roleAndPosition(
    p: Pick<ProfileRecord, 'role' | 'position'>
): string[] {
    const role = ROLES[p.role]?.display ?? p.role;
    const position = (p.position ?? '').trim();
    if (!position || position.toLowerCase() === role.toLowerCase())
        return [role];
    return [role, position];
}

/**
 * What the profile line says about the job: "Fired", "Left office", or nothing while they're
 * employed or it's unknown. Never "Former" (Jade, 2026-12-20).
 */
export function employmentLabel(
    p: Pick<ProfileRecord, 'role' | 'employment'>
): string {
    const e = p.employment;
    if (!e || e.employed !== 'no') return '';
    if (e.separation && e.separation !== 'other')
        return SEPARATIONS[e.separation];
    return LEFT[p.role] ?? 'Left the job';
}

const LEFT: Record<string, string> = {
    police: 'Left the force',
    judges: 'Left the bench',
    prosecutors: 'Left office',
    politicians: 'Left office',
};

/** The case status for the profile line, or "" when there's none to show. */
export const caseStatusLabel = (p: Pick<ProfileRecord, 'caseStatus'>) =>
    p.caseStatus && p.caseStatus.value !== 'none'
        ? (CASE_STATUSES[p.caseStatus.value] ?? '')
        : '';

/**
 * What a card's status line says when a source says there's no case (`caseStatus` `none`) and
 * there's nothing else to show: no separation, investigation, lawsuit or settlement. Only then:
 * missing data never reads as a clean record. One constant so the wording is easy to change
 * (Jade, 2026-12-20).
 */
export const NO_RECORD_LABEL = 'No charges or lawsuits';

/**
 * Event types that close an investigation when they come after it (a later date): the case moved
 * on (charged, cleared, convicted…) or the job ended. The newer outcome then speaks for itself,
 * through the case status or employment, so "Investigated" is dropped.
 */
const CLOSES_INVESTIGATION: ReadonlySet<EventType> = new Set<EventType>([
    'charged',
    'indicted',
    'pleaded-guilty',
    'pleaded-no-contest',
    'convicted',
    'acquitted',
    'charges-dropped',
    'mistrial',
    'sentenced',
    'cleared',
    'pardoned',
    'fired',
]);

/**
 * Event types that are also case statuses. When a profile has no `caseStatus` at all, the latest of
 * these events stands in for it, so a profile with an `acquitted` event never reads as having no
 * charges.
 */
const CASE_EVENTS: ReadonlySet<string> = new Set(
    Object.keys(CASE_STATUSES).filter((k) => Object.hasOwn(EVENT_TYPES, k))
);

/**
 * The card's status line (Jade, 2026-12-20), in this order:
 * 1. the case status ("Convicted"), or with no `caseStatus` the latest event that is one
 *    (CASE_EVENTS),
 * 2. "Investigated" when there's an `investigation` event and no later event closes it
 *    (CLOSES_INVESTIGATION), unless the case status already says "Under investigation",
 * 3. "Settled" when there's a `settlement` event, otherwise "Lawsuit" for one `lawsuit` event or
 *    "2 lawsuits" for more; left out when the case status is already "Sued" or "Settled",
 * 4. how they left the job ("Fired").
 * Each part shows once. With nothing to show it's `[NO_RECORD_LABEL]` only when the case status is
 * `none` (a source says there's no case) and there's no investigation, lawsuit or settlement
 * event; otherwise `[]` and the card leaves the line empty. Missing data is never a clean record.
 */
export function recordLineParts(
    p: Pick<ProfileRecord, 'role' | 'employment' | 'caseStatus'> & {
        events?: readonly Pick<TimelineEvent, 'type' | 'date'>[];
    }
): string[] {
    const events = p.events ?? [];
    const status = p.caseStatus?.value;
    const caseEvent = p.caseStatus
        ? undefined
        : events
              .filter((e) => CASE_EVENTS.has(e.type))
              .reduce<Pick<TimelineEvent, 'type' | 'date'> | undefined>(
                  (a, e) => (!a || e.date >= a.date ? e : a),
                  undefined
              );
    const parts = [
        caseEvent
            ? CASE_STATUSES[caseEvent.type as CaseStatus]
            : caseStatusLabel(p),
    ];

    const investigations = events.filter((e) => e.type === 'investigation');
    if (investigations.length > 0 && status !== 'under-investigation') {
        const latest = investigations.reduce(
            (a, e) => (e.date > a ? e.date : a),
            ''
        );
        const closed = events.some(
            (e) => CLOSES_INVESTIGATION.has(e.type) && e.date > latest
        );
        if (!closed) parts.push('Investigated');
    }

    if (status !== 'sued' && status !== 'settled') {
        const lawsuits = events.filter((e) => e.type === 'lawsuit').length;
        if (events.some((e) => e.type === 'settlement')) parts.push('Settled');
        else if (lawsuits === 1) parts.push('Lawsuit');
        else if (lawsuits > 1) parts.push(`${lawsuits} lawsuits`);
    }

    parts.push(employmentLabel(p));
    const shown = [...new Set(parts.filter(Boolean))];
    if (shown.length > 0) return shown;
    const sourcedNoCase =
        status === 'none' &&
        !events.some((e) =>
            ['investigation', 'lawsuit', 'settlement'].includes(e.type)
        );
    return sourcedNoCase ? [NO_RECORD_LABEL] : [];
}

/** The whole line: "Police · Sergeant · Fired · Convicted". */
export const standingParts = (
    p: Pick<ProfileRecord, 'role' | 'position' | 'employment' | 'caseStatus'>
) =>
    [...roleAndPosition(p), employmentLabel(p), caseStatusLabel(p)].filter(
        Boolean
    );

/** The site a link points to, without "www.". */
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

/** Keys a stored profile may have. Anything else is a typo and is refused. */
const PROFILE_KEYS = [
    'id',
    'role',
    'name',
    'position',
    'department',
    'departmentUrl',
    'state',
    'city',
    'keywords',
    'summary',
    'employment',
    'caseStatus',
    'district',
    'districtUrl',
    'details',
    'added',
    'image',
    'events',
    'sources',
    'media',
] as const;

/** A headshot in profiles/ in Cloud Storage: jane-doe.jpg, or an upload's jane-doe-3f9c2a1b.jpg. */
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
     * The size in bytes of a file in profiles/media/ in Cloud Storage, or undefined when it's
     * missing. Leave out where the sizes aren't known (the admin editor checks them on upload).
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
        if (key === 'title')
            errors.push(
                'title was replaced by position (the rank or office only, like Sergeant) and employment (2026-12-20)'
            );
        else if (key === 'status')
            errors.push(
                'status was replaced by employment and caseStatus (2026-12-20)'
            );
        else if (!(PROFILE_KEYS as readonly string[]).includes(key))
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
    for (const key of ['name', 'position', 'department'])
        if (!text(input, key)) errors.push(`${key} is empty`);
    if (/^(former|ex-|retired)\b/i.test(text(input, 'position')))
        errors.push(
            'position is the rank or office only, without "Former" or "Retired": employment says whether they still hold it'
        );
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
            `image "${image}" must be a lowercase .jpg, .png or .webp name in profiles/ (photo storage), like jane-doe.jpg`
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

    const employment = readEmployment(input.employment, errors);

    let caseStatus: ProfileRecord['caseStatus'];
    if (input.caseStatus !== undefined && input.caseStatus !== null) {
        if (!isObject(input.caseStatus))
            errors.push('caseStatus must be an object');
        else {
            const t = reader(errors, 'caseStatus.');
            const s = {
                value: t(input.caseStatus, 'value'),
                date: t(input.caseStatus, 'date'),
                url: t(input.caseStatus, 'url'),
            };
            if (s.value || s.date || s.url) {
                if (!Object.hasOwn(CASE_STATUSES, s.value))
                    errors.push(
                        `caseStatus "${s.value}" must be one of: ${list(CASE_STATUSES)}`
                    );
                if (!isRealDate(s.date))
                    errors.push(
                        `caseStatus.date "${s.date}" must be a real date written YYYY-MM-DD`
                    );
                if (!isHttpUrl(s.url))
                    errors.push(
                        'caseStatus needs a url (every claim needs a source)'
                    );
                caseStatus = { ...s, value: s.value as CaseStatus };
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
        // Videos have their own section (Jade, 2026-12-20): a YouTube link belongs in media.
        if (youTubeId(s.url))
            problems.push(
                'is a YouTube video: add it to media as a youtube item, not to sources'
            );
        errors.push(...problems.map((p) => `${at}: ${p}`));
        if (problems.length === 0) sources.push(s);
    });

    const events: TimelineEvent[] = [];
    /** Each kept event's place in the input, for error messages. */
    const eventAt: string[] = [];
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
        const harm = t(v, 'harm');
        const kind = t(v, 'kind');
        const confirmation = t(v, 'confirmation');
        const incident = t(v, 'incident');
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
        if (harm && !Object.hasOwn(HARMS, harm))
            problems.push(`harm "${harm}" must be one of: ${list(HARMS)}`);
        if (kind && !Object.hasOwn(EVENT_KINDS, kind))
            problems.push(
                `kind "${kind}" must be one of: ${list(EVENT_KINDS)}`
            );
        if (confirmation && !Object.hasOwn(CONFIRMATIONS, confirmation))
            problems.push(
                `confirmation "${confirmation}" must be one of: ${list(CONFIRMATIONS)}`
            );
        if (confirmation && e.type !== 'incident' && !harm && !kind)
            problems.push(
                'confirmation is only for incidents (type incident, or a harm or kind set)'
            );
        if (incident && !isRealDate(incident))
            problems.push(
                `incident "${incident}" must be the linked incident's date, written YYYY-MM-DD`
            );
        if (incident && (e.type === 'incident' || harm || kind))
            problems.push(
                'incident is only for outcomes (an incident can’t be linked to another incident)'
            );
        if (
            e.type === 'commendation' &&
            (harm || kind || confirmation || incident || amount !== undefined)
        )
            problems.push(
                'a commendation can’t have a harm, kind, confirmation, linked incident or amount'
            );
        for (const key of Object.keys(v))
            if (!EVENT_KEYS.includes(key))
                problems.push(`unknown field "${key}"`);
        errors.push(...problems.map((p) => `${at}: ${p}`));
        if (problems.length > 0) return;
        const event: TimelineEvent = { ...e, type: e.type as EventType };
        if (amount !== undefined) event.amount = amount;
        if (harm) event.harm = harm as Harm;
        if (kind) event.kind = kind as EventKind;
        if (confirmation) event.confirmation = confirmation as Confirmation;
        if (incident) event.incident = incident;
        events.push(event);
        eventAt.push(at);
    });
    // An outcome's `incident` must name exactly one incident on this profile, by its date.
    events.forEach((e, i) => {
        if (!e.incident) return;
        const matches = events.filter(
            (o) => isIncident(o) && o.date === e.incident
        ).length;
        if (matches === 0)
            errors.push(
                `${eventAt[i]}: incident "${e.incident}" doesn't match any incident on this profile (use the incident's date)`
            );
        else if (matches > 1)
            errors.push(
                `${eventAt[i]}: incident "${e.incident}" matches ${matches} incidents on that date, so it can't say which one`
            );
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
        position: text(input, 'position'),
        department: text(input, 'department'),
        departmentUrl,
        state: state as StateCode | '',
        city: text(input, 'city'),
        keywords,
        employment,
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
    if (caseStatus) profile.caseStatus = caseStatus;
    return { profile, errors };
}

/** Keys an event may have. */
const EVENT_KEYS = [
    'date',
    'type',
    'description',
    'url',
    'amount',
    'harm',
    'kind',
    'confirmation',
    'incident',
];

/**
 * Checks `employment`. Missing means unknown. A separation (fired, resigned…) needs employed "no"
 * and a source; a date or link, when given, must be real.
 */
function readEmployment(value: unknown, errors: string[]): Employment {
    if (value === undefined || value === null) return { employed: 'unknown' };
    if (!isObject(value)) {
        errors.push('employment must be an object');
        return { employed: 'unknown' };
    }
    const t = reader(errors, 'employment.');
    for (const key of Object.keys(value))
        if (!['employed', 'separation', 'date', 'url'].includes(key))
            errors.push(`employment: unknown field "${key}"`);
    const employed = t(value, 'employed') || 'unknown';
    const separation = t(value, 'separation');
    const date = t(value, 'date');
    const url = t(value, 'url');
    if (!Object.hasOwn(EMPLOYED, employed))
        errors.push(
            `employment.employed "${employed}" must be one of: ${list(EMPLOYED)}`
        );
    if (separation) {
        if (!Object.hasOwn(SEPARATIONS, separation))
            errors.push(
                `employment.separation "${separation}" must be one of: ${list(SEPARATIONS)}`
            );
        if (employed !== 'no')
            errors.push(
                'employment.separation needs employed "no" (they left the job)'
            );
        if (!url)
            errors.push(
                'employment.separation needs a url (every claim needs a source)'
            );
    }
    if (date && !isRealDate(date))
        errors.push(
            `employment.date "${date}" must be a real date written YYYY-MM-DD`
        );
    if (url && !isHttpUrl(url))
        errors.push(`employment.url isn't a web address`);
    if ((date || url) && employed === 'unknown')
        errors.push(
            'employment has a date or link but employed is "unknown": say yes or no'
        );
    const out: Employment = { employed: employed as Employed };
    if (separation) out.separation = separation as Separation;
    if (date) out.date = date;
    if (url) out.url = url;
    return out;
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
        if (youTubeId(url))
            problems.push('is a YouTube video: use type youtube, not article');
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
