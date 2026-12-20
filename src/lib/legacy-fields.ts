// The old `title` and `status` fields (until 2026-12-20), and how they map onto `position`,
// `employment` and `caseStatus`. Two users:
//   - `pnpm migrate:fields` (src/lib/field-migration.ts) maps every stored profile once, and puts
//     what it can't map with confidence on a review list instead of guessing.
//   - TEMPORARY: documentToProfile() derives the new fields from the old ones for documents the
//     migration hasn't reached, so the site keeps working between the merge and the migration.
//     Remove `withDerivedFields` (and its call) once the migration has run in production.
// Pure. Node runs this file directly, so use only erasable TypeScript.
import {
    POSITIONS,
    type CaseStatus,
    type Employment,
    type ProfileRecord,
    type Separation,
    type TimelineEvent,
} from './profile-data.ts';

/** The old `status.value`s. */
export const LEGACY_STATUSES = [
    'active',
    'suspended',
    'fired',
    'resigned',
    'retired',
    'charged',
    'convicted',
    'acquitted',
    'pardoned',
    'cleared',
    'left-office',
] as const;

export type LegacyStatus = (typeof LEGACY_STATUSES)[number];

export interface LegacyStatusField {
    value: string;
    date: string;
    url: string;
}

/** Old status → case status. The employment statuses aren't here. */
const STATUS_TO_CASE: Partial<Record<string, CaseStatus>> = {
    charged: 'charged',
    convicted: 'convicted',
    acquitted: 'acquitted',
    pardoned: 'pardoned',
    cleared: 'cleared',
};

/** Old status → how they left. */
const STATUS_TO_SEPARATION: Partial<Record<string, Separation>> = {
    fired: 'fired',
    resigned: 'resigned',
    retired: 'retired',
};

/**
 * Words in old titles → a position, checked in this order (longer, more specific first). Each
 * matches whole words, without regard to case. Everything else in the title (the agency, the
 * place) already lives in department, city and state.
 */
const TITLE_WORDS: [RegExp, string][] = [
    [/\bU\.?S\.? District Judge\b/i, 'U.S. District Judge'],
    [/\bActing Justice\b/i, 'Acting Justice'],
    [/\bJustice\b/i, 'Justice'],
    [/\bJudge\b/i, 'Judge'],
    [/\bMagistrate\b/i, 'Magistrate'],
    [/\bU\.?S\.? Attorney General\b/i, 'U.S. Attorney General'],
    [/\bAttorney General\b/i, 'Attorney General'],
    [/\bDistrict Attorney\b/i, 'District Attorney'],
    [/\bState'?s Attorney\b/i, "State's Attorney"],
    [/\bProsecutor\b/i, 'Prosecutor'],
    [/\bPresident of the United States\b/i, 'President'],
    [/\bLieutenant Governor\b/i, 'Lieutenant Governor'],
    [/\bGovernor\b/i, 'Governor'],
    [/\bMayor\b/i, 'Mayor'],
    [/\bU\.?S\.? Senator\b/i, 'U.S. Senator'],
    [/\bU\.?S\.? Representative\b/i, 'U.S. Representative'],
    [/\bState Senator\b/i, 'State Senator'],
    [/\bState Representative\b/i, 'State Representative'],
    [/\bDeputy Chief\b/i, 'Deputy Chief'],
    [/\bSheriff\b(?!'s)/i, 'Sheriff'],
    [/\bChief\b/i, 'Chief'],
    [/\bCaptain\b/i, 'Captain'],
    [/\bLieutenant\b/i, 'Lieutenant'],
    [/\bSergeant\b/i, 'Sergeant'],
    [/\bCorporal\b/i, 'Corporal'],
    [/\bDetective\b/i, 'Detective'],
    [/\bTrooper\b/i, 'Trooper'],
    [/\bDeputy\b/i, 'Deputy'],
    [/\bOfficer\b/i, 'Officer'],
];

const KNOWN_POSITIONS: string[] = Object.values(POSITIONS).flat();

export interface TitleMapping {
    /** The position, or "" when the title couldn't be mapped with confidence. */
    position: string;
    /** The title said "Former" (or "Ex-"). */
    former: boolean;
    /** The title said "Retired". */
    retired: boolean;
    /** Text the title had that the position drops, worth a look (a second office, a note). */
    dropped: string;
    /** Why it couldn't be mapped, when it couldn't. */
    problem: string;
}

/**
 * An old title → a position. "Former Police Officer" → Officer, former. "Governor of Ohio" →
 * Governor. A title with two offices ("Speaker…; U.S. Representative…") or no known rank word
 * isn't mapped: `problem` says why.
 */
export function mapTitle(title: string): TitleMapping {
    const t = title.trim().replace(/\s+/g, ' ');
    const out: TitleMapping = {
        position: '',
        former: false,
        retired: false,
        dropped: '',
        problem: '',
    };
    if (!t) return { ...out, problem: 'no title' };
    // Text in brackets or after a semicolon is a note or a second office: dropped, and reported.
    const extra = [...t.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim());
    let main = t.replace(/\s*\([^)]*\)/g, '');
    const parts = main.split(/\s*;\s*/);
    main = parts[0];
    extra.push(...parts.slice(1));
    out.dropped = extra.filter(Boolean).join('; ');

    const flags = main.match(/^(former|ex-|retired)\s*/i);
    if (flags) {
        if (/retired/i.test(flags[1])) out.retired = true;
        else out.former = true;
        main = main.slice(flags[0].length);
    }
    // "former" written further in, as in "…; former U.S. Secretary of Homeland Security".
    if (/\bformer\b/i.test(out.dropped) && parts.length > 1)
        return {
            ...out,
            problem: `two offices in the title ("${t}"): pick the one the profile is about`,
        };

    const hits = TITLE_WORDS.filter(([re]) => re.test(main));
    if (hits.length === 0)
        return { ...out, problem: `no known rank or office in "${t}"` };
    if (parts.length > 1) {
        // A second office after a semicolon: map only when it's the same office.
        const second = TITLE_WORDS.find(([re]) => re.test(parts[1]));
        if (second && second[1] !== hits[0][1])
            return {
                ...out,
                problem: `two offices in the title ("${t}"): pick the one the profile is about`,
            };
    }
    out.position = hits[0][1];
    return out;
}

const SEPARATION_EVENTS: Partial<Record<string, Separation>> = {
    fired: 'fired',
    resigned: 'resigned',
    retired: 'retired',
};

const BACK_EVENTS = new Set(['reinstated', 'rehired']);

export interface LegacyMapping {
    position: string;
    employment: Employment;
    caseStatus?: ProfileRecord['caseStatus'];
    /** Couldn't be mapped with confidence: the profile isn't written by the migration. */
    blocking: string[];
    /** Mapped, but worth Jade's look. */
    review: string[];
    /** How each value was found, for the dry run's table. */
    notes: string[];
}

/** The newest event of the given types, if any (events are oldest first; ties keep the last). */
function newest(
    events: TimelineEvent[],
    test: (e: TimelineEvent) => boolean
): TimelineEvent | undefined {
    let found: TimelineEvent | undefined;
    for (const e of events)
        if (test(e) && (!found || e.date >= found.date)) found = e;
    return found;
}

/**
 * An old profile's title, status and events → position, employment and case status.
 *
 * Employment, in order:
 *   1. An employment status (active, suspended, fired, resigned, retired, left-office) with its
 *      date and link. A title saying "Former" with status active is a conflict: unknown.
 *   2. Otherwise the newest fired/resigned/retired event, unless a reinstated/rehired event comes
 *      after it (then unknown, for review). It's "no", with that separation, date and link.
 *   3. Otherwise "Former"/"Retired" in the title: employed "no", with no separation (there's no
 *      source to cite).
 *   4. Otherwise unknown. A title without "Former" isn't a source that they still work there.
 * Case status: the old status when it was a legal one, with its date and link. Otherwise none.
 */
export function mapLegacy(input: {
    role: string;
    title: string;
    status?: LegacyStatusField | null;
    events: TimelineEvent[];
}): LegacyMapping {
    const t = mapTitle(input.title);
    const out: LegacyMapping = {
        position: t.position,
        employment: { employed: 'unknown' },
        blocking: [],
        review: [],
        notes: [],
    };
    if (t.problem) out.blocking.push(`position: ${t.problem}`);
    if (t.dropped)
        out.review.push(`title text not kept in position: "${t.dropped}"`);
    if (
        t.position &&
        !(
            POSITIONS[input.role as keyof typeof POSITIONS] as readonly string[]
        )?.includes(t.position) &&
        KNOWN_POSITIONS.includes(t.position)
    )
        out.review.push(
            `position "${t.position}" is unusual for role ${input.role}`
        );

    const status = input.status?.value ? input.status : undefined;
    const sourced = status && status.url && status.date;
    const events = input.events ?? [];

    // Case status.
    if (status && STATUS_TO_CASE[status.value]) {
        if (sourced)
            out.caseStatus = {
                value: STATUS_TO_CASE[status.value] as CaseStatus,
                date: status.date,
                url: status.url,
            };
        else out.review.push(`status "${status.value}" has no date or link`);
    }

    // Employment.
    const leftEvent = newest(events, (e) => !!SEPARATION_EVENTS[e.type]);
    const backEvent = newest(events, (e) => BACK_EVENTS.has(e.type));
    const separation = status ? STATUS_TO_SEPARATION[status.value] : undefined;
    if (separation && sourced) {
        out.employment = {
            employed: 'no',
            separation,
            date: status.date,
            url: status.url,
        };
        out.notes.push(`employment from status "${status.value}"`);
    } else if (
        (status?.value === 'active' || status?.value === 'suspended') &&
        sourced
    ) {
        if (t.former || t.retired) {
            out.review.push(
                `title says "${t.former ? 'Former' : 'Retired'}" but status is "${status.value}": employment left unknown`
            );
        } else {
            out.employment = {
                employed: 'yes',
                date: status.date,
                url: status.url,
            };
            out.notes.push(`employment from status "${status.value}"`);
            if (status.value === 'suspended')
                out.review.push('status was "suspended": mapped to employed');
        }
    } else if (status?.value === 'left-office' && sourced) {
        out.employment = {
            employed: 'no',
            date: status.date,
            url: status.url,
        };
        out.notes.push('employment from status "left-office"');
    } else if (leftEvent && !(backEvent && backEvent.date >= leftEvent.date)) {
        out.employment = {
            employed: 'no',
            separation: SEPARATION_EVENTS[leftEvent.type],
            date: leftEvent.date,
            url: leftEvent.url,
        };
        out.notes.push(`employment from the ${leftEvent.type} event`);
        if (!t.former && !t.retired)
            out.review.push(
                `a ${leftEvent.type} event, but the title "${input.title}" doesn't say Former`
            );
    } else if (leftEvent && backEvent) {
        out.review.push(
            `${backEvent.type} after ${leftEvent.type}: employment left unknown`
        );
    } else if (t.retired && !backEvent) {
        out.employment = { employed: 'no' };
        out.notes.push('employment from "Retired" in the title (no source)');
        out.review.push(
            'retired per title only: add the source and separation'
        );
    } else if (t.former && !backEvent) {
        out.employment = { employed: 'no' };
        out.notes.push('employment from "Former" in the title (no source)');
    } else if (t.former && backEvent) {
        out.review.push(
            `title says Former but there's a ${backEvent.type} event: employment left unknown`
        );
    } else {
        out.notes.push('employment unknown (no status, no separation event)');
    }
    if (status && !sourced && !STATUS_TO_CASE[status.value])
        out.review.push(`status "${status.value}" has no date or link`);
    return out;
}

/**
 * TEMPORARY (until `pnpm migrate:fields` has run in production): a stored profile with the old
 * `title`/`status` and none of the new fields gets position, employment and caseStatus derived
 * from them, and loses the old ones, so the pages and the editor only ever see the new shape.
 * A title that can't be mapped keeps its text, minus "Former", as the position.
 */
export function withDerivedFields(record: Record<string, unknown>): void {
    const hasNew = typeof record.position === 'string' && !!record.position;
    const title = typeof record.title === 'string' ? record.title : '';
    const status =
        record.status && typeof record.status === 'object'
            ? (record.status as LegacyStatusField)
            : undefined;
    if (!hasNew) {
        const m = mapLegacy({
            role: String(record.role ?? ''),
            title,
            status,
            events: Array.isArray(record.events)
                ? (record.events as TimelineEvent[])
                : [],
        });
        record.position =
            m.position ||
            title
                .replace(/^(former|ex-|retired)\s*/i, '')
                .replace(/\s*\([^)]*\)/g, '')
                .trim();
        if (!record.employment) record.employment = m.employment;
        if (!record.caseStatus && m.caseStatus)
            record.caseStatus = m.caseStatus;
    }
    if (!record.employment) record.employment = { employed: 'unknown' };
    delete record.title;
    delete record.status;
}
