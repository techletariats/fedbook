// The Record score (Jade, 2026-12-20; incident-based since the same day): 0 to 100, calculated
// only from a profile's sourced record. Points come only from incidents, what the person did.
// Convictions, firings and settlements add nothing: they're proof, shown next to the incidents,
// and they decide whether an incident counts in full (established) or at half (alleged). Every
// line has its source link, so the score is explainable line by line.
// The full rubric is in Documentation/Profile Data - Fields and Sourcing Rules.md ("Record score").
//
// Public since 2026-12-20 (Jade), shown as SCORE_LABEL ("Documented harm"): the admin pages always
// show it; the public pages show it while SHOW_RECORD_SCORE_PUBLICLY is true. Pure and dependency-free (Node runs it too), so use only
// erasable TypeScript.
import {
    CASE_STATUSES,
    EVENT_KINDS,
    EVENT_TYPES,
    HARMS,
    SEPARATIONS,
    type CaseStatus,
    type Confirmation,
    type EventKind,
    type Harm,
    type ProfileRecord,
    type TimelineEvent,
} from './profile-data.ts';

/** The one switch for showing the score on the public site. Jade turned it on, 2026-12-20. */
export const SHOW_RECORD_SCORE_PUBLICLY = true;

/**
 * The score's name wherever the UI shows it. One place, so a rename is one line (Jade is choosing
 * a plainer name than "Record score", 2026-12-20). Code identifiers keep "record score".
 */
export const SCORE_LABEL = 'Documented harm';
/** The short form, on the cards' score bar ("Harm level · 30 Moderate") and short badges. */
export const SCORE_SHORT_LABEL = 'Harm level';
export const MAX_SCORE = 100;

/** The word for a score, shown next to the number: "High · 60". */
export type ScoreBand = 'None' | 'Low' | 'Moderate' | 'High' | 'Severe';

/** 0 None, 1-29 Low, 30-59 Moderate, 60-79 High, 80-100 Severe. The only place bands are defined. */
export function scoreBand(score: number): ScoreBand {
    if (score >= 80) return 'Severe';
    if (score >= 60) return 'High';
    if (score >= 30) return 'Moderate';
    if (score >= 1) return 'Low';
    return 'None';
}

/** The three colors a score can have (Jade, 2026-12-20: easier to tell apart than a scale). */
export type ScoreTone = 'neutral' | 'yellow' | 'red';

/** 0 grey (None), 1-59 yellow (Low, Moderate), 60-100 red (High, Severe). The only place it's set. */
export function scoreTone(score: number): ScoreTone {
    if (score >= 60) return 'red';
    if (score >= 1) return 'yellow';
    return 'neutral';
}

/** Each tone in OKLCH: a clear yellow and a clear red, visible on the light and dark background. */
const TONES: Record<ScoreTone, [number, number, number]> = {
    neutral: [0.7, 0, 0],
    yellow: [0.87, 0.17, 100],
    red: [0.63, 0.22, 25],
};

/**
 * The score's color, by its tone (`scoreTone()`): the only place it's defined. Use it for a dot,
 * a bar, a border or (with `alpha`) a subtle tinted fill, never for text: text stays the theme's
 * foreground, so it keeps its contrast in light and dark. The band word always shows too, so
 * color is never the only signal.
 */
export function scoreColor(score: number, alpha = 1): string {
    const [l, c, h] = TONES[scoreTone(score)];
    return `oklch(${l} ${c} ${h}${alpha < 1 ? ` / ${alpha}` : ''})`;
}

/** "High · 60". */
export const scoreText = (score: number) => `${scoreBand(score)} · ${score}`;

/** An incident's points by the worst harm its source describes. */
export const HARM_POINTS: Record<Harm, number> = {
    death: 60,
    'serious-injury': 45,
    sexual: 45,
    injury: 30,
    threat: 15,
    none: 0,
};

/**
 * An incident's points by its kind, for conduct without physical harm. Violence adds nothing on
 * its own: its harm says how bad it was. An incident's points are the larger of harm and kind.
 */
export const KIND_POINTS: Record<EventKind, number> = {
    'failure-to-protect': 20,
    'abuse-of-power': 20,
    dishonesty: 15,
    corruption: 15,
    violence: 0,
    other: 0,
};

/** An alleged incident counts at this share, rounded up. */
export const ALLEGED_SHARE = 0.5;

/** Event types that establish the conduct on a profile, and their proof label. */
const ESTABLISHING_EVENTS: Partial<Record<string, string>> = {
    convicted: 'convicted',
    'pleaded-guilty': 'pleaded guilty',
    'pleaded-no-contest': 'pleaded no contest',
    sentenced: 'sentenced',
    fired: 'fired',
    settlement: 'settled',
};

/** Case statuses that establish the conduct. */
const ESTABLISHING_CASE = new Set<CaseStatus>([
    'convicted',
    'pleaded-guilty',
    'pleaded-no-contest',
    'settled',
]);

/** Separations that establish the conduct. Resigning or retiring doesn't. */
const ESTABLISHING_SEPARATIONS = new Set([
    'fired',
    'discharged',
    'decertified',
]);

/** Pending steps: with only these (and nothing establishing or ending the case), it's alleged. */
const PENDING_EVENTS = new Set([
    'investigation',
    'charged',
    'indicted',
    'mistrial',
]);
const PENDING_CASE = new Set<CaseStatus>([
    'under-investigation',
    'charged',
    'indicted',
    'mistrial',
]);

/**
 * Steps that end a case without a conviction. The act itself (a fatal shooting) is usually not in
 * dispute; its legality was. So the incident still counts in full, labelled.
 */
const CLEARING_EVENTS = new Set(['acquitted', 'charges-dropped', 'cleared']);
const CLEARING_CASE = new Set<CaseStatus>([
    'acquitted',
    'charges-dropped',
    'cleared',
]);

/** Other outcome events shown as proof labels, adding nothing and deciding nothing. */
const OTHER_PROOF_EVENTS = new Set([
    'lawsuit',
    'suspended',
    'pardoned',
    'clemency',
    'appeal',
]);

/** An event that describes what the person did: an `incident`, or any event with a harm or kind. */
export const isIncident = (e: TimelineEvent) =>
    e.type === 'incident' || !!e.harm || !!e.kind;

export interface ScoreItem {
    /** YYYY-MM-DD of the incident, or "" when there's none. */
    date: string;
    /** "Incident", or the event's type when another event carries the harm or kind. */
    label: string;
    /** What it adds: full points when established, half (rounded up) when alleged. */
    points: number;
    /** Before halving. */
    fullPoints: number;
    /** "Harm: Death", "Kind: Abuse of power…", with the halving when alleged. */
    reason: string;
    confirmation: Confirmation;
    /** Whether `confirmation` comes from the event's override rather than the profile. */
    overridden: boolean;
    /** What backs it up, adding no points: "convicted", "fired", "settled $6,000,000", "acquitted". */
    proof: string[];
    /** The incident's source. */
    url?: string;
    /** The event's place in profile.events. */
    event?: number;
}

export interface RecordScore {
    score: number;
    /** Before the cap at 100. */
    raw: number;
    /** One line per tagged incident, biggest first. */
    items: ScoreItem[];
    /** The profile-wide default for incidents without an override. */
    confirmation: Confirmation;
    /** Incidents without a harm or kind: the score can't see them until they're tagged. */
    untagged: number;
}

const money = (n: number) => `$${n.toLocaleString('en-US')}`;

function eventProof(e: TimelineEvent): string | undefined {
    if (e.type === 'settlement')
        return e.amount !== undefined
            ? `settled ${money(e.amount)}`
            : 'settled';
    if (ESTABLISHING_EVENTS[e.type]) return ESTABLISHING_EVENTS[e.type];
    if (
        PENDING_EVENTS.has(e.type) ||
        CLEARING_EVENTS.has(e.type) ||
        OTHER_PROOF_EVENTS.has(e.type)
    )
        return (EVENT_TYPES[e.type] ?? e.type).toLowerCase();
    return undefined;
}

/**
 * The profile-wide confirmation. Established: a conviction, plea, sentence, firing,
 * decertification or settlement anywhere on the profile; or a case that ended without a
 * conviction (the act is usually undisputed, its legality wasn't); or no pending case at all.
 * Alleged: the only outcomes are pending (investigation, charged, indicted, a mistrial).
 * Profile-level evidence: an approximation, which an incident's `confirmation` overrides.
 */
export function profileConfirmation(
    p: Pick<ProfileRecord, 'events' | 'employment' | 'caseStatus'>
): Confirmation {
    const events = p.events ?? [];
    const cs = p.caseStatus?.value;
    const sep = p.employment?.employed === 'no' && p.employment.separation;
    const established =
        events.some((e) => ESTABLISHING_EVENTS[e.type]) ||
        (cs !== undefined && ESTABLISHING_CASE.has(cs)) ||
        (!!sep && ESTABLISHING_SEPARATIONS.has(sep));
    if (established) return 'established';
    const cleared =
        events.some((e) => CLEARING_EVENTS.has(e.type)) ||
        (cs !== undefined && CLEARING_CASE.has(cs));
    if (cleared) return 'established';
    const pending =
        events.some((e) => PENDING_EVENTS.has(e.type)) ||
        (cs !== undefined && PENDING_CASE.has(cs));
    return pending ? 'alleged' : 'established';
}

function incidentPoints(e: TimelineEvent): { points: number; reason: string } {
    const harm = e.harm ? HARM_POINTS[e.harm] : 0;
    const kind = e.kind ? KIND_POINTS[e.kind] : 0;
    if (e.harm && harm >= kind)
        return { points: harm, reason: `Harm: ${HARMS[e.harm]}` };
    if (e.kind && kind > 0)
        return { points: kind, reason: `Kind: ${EVENT_KINDS[e.kind]}` };
    return {
        points: 0,
        reason: e.harm
            ? `Harm: ${HARMS[e.harm]}`
            : `Kind: ${EVENT_KINDS[e.kind!]}`,
    };
}

/**
 * The Record score for a profile, with its breakdown. Rubric:
 *   1. Points come only from incidents (events of type `incident`, or any event with a `harm` or
 *      `kind`), one event per incident: the larger of its harm points (death 60, serious injury
 *      45, sexual violence 45, injury 30, threat 15, none 0) and its kind points (failure to
 *      protect 20, abuse of power 20, dishonesty 15, corruption 15, violence 0, other 0).
 *   2. Several incidents add up; the total is capped at 100.
 *   3. Convictions, pleas, sentences, firings, decertification, settlements and lawsuits add
 *      nothing. They show as proof labels on the incidents.
 *   4. An incident counts in full when established, at half (rounded up) when alleged; see
 *      profileConfirmation(). An event's `confirmation` overrides that default.
 * Proof labels: an outcome event goes on the latest incident on or before its date (the first
 * incident when it's earlier than all of them); the case status and employment go on the latest
 * incident on or before their date (or the latest incident when they have none).
 */
export function recordScore(
    p: Pick<ProfileRecord, 'events' | 'employment' | 'caseStatus'>
): RecordScore {
    const events = p.events ?? [];
    const confirmation = profileConfirmation(p);
    const incidents = events
        .map((e, i) => ({ e, i }))
        .filter(({ e }) => isIncident(e))
        .sort((a, b) => a.e.date.localeCompare(b.e.date) || a.i - b.i);
    const tagged = incidents.filter(({ e }) => e.harm || e.kind);
    const proof = new Map<number, string[]>(tagged.map(({ i }) => [i, []]));

    /** The tagged incident a dated fact belongs to. */
    const owner = (date: string | undefined) => {
        if (tagged.length === 0) return undefined;
        if (!date) return tagged[tagged.length - 1].i;
        const before = tagged.filter(({ e }) => e.date <= date);
        return (before.length > 0 ? before[before.length - 1] : tagged[0]).i;
    };
    const addProof = (date: string | undefined, text: string) => {
        const at = owner(date);
        if (at === undefined) return;
        const list = proof.get(at)!;
        if (!list.includes(text)) list.push(text);
    };

    events.forEach((e, i) => {
        const text = eventProof(e);
        if (!text) return;
        // An outcome event that carries the harm or kind (a conviction describing the act) is
        // its own incident, and its own proof.
        if (proof.has(i)) proof.get(i)!.push(text);
        else if (!isIncident(e)) addProof(e.date, text);
    });
    const cs = p.caseStatus;
    if (cs && cs.value !== 'none')
        addProof(cs.date, CASE_STATUSES[cs.value].toLowerCase());
    const emp = p.employment;
    if (
        emp?.employed === 'no' &&
        emp.separation &&
        ESTABLISHING_SEPARATIONS.has(emp.separation)
    )
        addProof(emp.date, SEPARATIONS[emp.separation].toLowerCase());

    const items: ScoreItem[] = tagged.map(({ e, i }) => {
        const { points: full, reason } = incidentPoints(e);
        const confirmed = e.confirmation ?? confirmation;
        const points =
            confirmed === 'alleged' ? Math.ceil(full * ALLEGED_SHARE) : full;
        return {
            date: e.date,
            label: EVENT_TYPES[e.type] ?? e.type,
            points,
            fullPoints: full,
            reason:
                confirmed === 'alleged' && full > 0
                    ? `${reason}, alleged (half weight): ${full} → ${points}`
                    : reason,
            confirmation: confirmed,
            overridden: e.confirmation !== undefined,
            proof: proof.get(i) ?? [],
            url: e.url,
            event: i,
        };
    });

    const raw = items.reduce((n, i) => n + i.points, 0);
    items.sort((a, b) => b.points - a.points || a.date.localeCompare(b.date));
    return {
        score: Math.min(MAX_SCORE, raw),
        raw,
        items,
        confirmation,
        untagged: incidents.length - tagged.length,
    };
}

/** The top lines, for a list: "Harm: Death +60 (convicted, fired)". */
export const topReasons = (s: RecordScore, count = 3) =>
    s.items
        .filter((i) => i.points > 0)
        .slice(0, count)
        .map(
            (i) =>
                `${i.reason} +${i.points}${i.proof.length > 0 ? ` (${i.proof.join(', ')})` : ''}`
        );
