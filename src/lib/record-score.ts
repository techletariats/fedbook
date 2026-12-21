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
    isIncident,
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
export type ScoreBand = 'Neutral' | 'Low' | 'Moderate' | 'High' | 'Severe';

/**
 * 0 Neutral, 1-29 Low, 30-59 Moderate, 60-79 High, 80-100 Severe. The only place bands are
 * defined. 0 reads "Neutral", not "None" (Jade, 2026-12-20): no documented harm isn't a verdict.
 */
export function scoreBand(score: number): ScoreBand {
    if (score >= 80) return 'Severe';
    if (score >= 60) return 'High';
    if (score >= 30) return 'Moderate';
    if (score >= 1) return 'Low';
    return 'Neutral';
}

/**
 * Whether the record has a commendation: a sourced `commendation` event (exceptional work,
 * community service or another honorable mention; Jade, 2026-12-20). It adds nothing to the score.
 */
export const hasCommendation = (p: { events?: readonly { type: string }[] }) =>
    (p.events ?? []).some((e) => e.type === 'commendation');

/**
 * The word shown with the score on the bars: the band, or "Commended" when the score is 0 and the
 * record has a commendation (Jade, 2026-12-20), the only case that turns the bar green. A
 * commendation never changes the word for a score above 0.
 */
export const COMMENDED_LABEL = 'Commended';
export const scoreWord = (score: number, commended = false) =>
    commended && score === 0 ? COMMENDED_LABEL : scoreBand(score);

/** The colors a score can have (Jade, 2026-12-20: easier to tell apart than a scale). */
export type ScoreTone = 'neutral' | 'yellow' | 'red' | 'green';

/**
 * 0 grey (Neutral), 1-59 yellow (Low, Moderate), 60-100 red (High, Severe), and green at 0 when
 * the record has a commendation (`commended`, from hasCommendation()). The only place it's set.
 */
export function scoreTone(score: number, commended = false): ScoreTone {
    if (score >= 60) return 'red';
    if (score >= 1) return 'yellow';
    return commended ? 'green' : 'neutral';
}

/** Each tone in OKLCH: clear on the light and dark background. */
const TONES: Record<ScoreTone, [number, number, number]> = {
    neutral: [0.7, 0, 0],
    yellow: [0.87, 0.17, 100],
    red: [0.63, 0.22, 25],
    green: [0.72, 0.17, 150],
};

/**
 * The score's color, by its tone (`scoreTone()`): the only place it's defined. Use it for a dot,
 * a bar, a border or (with `alpha`) a subtle tinted fill, never for text: text stays the theme's
 * foreground, so it keeps its contrast in light and dark. The band word (or "Commended") always
 * shows too, so color is never the only signal.
 */
export function scoreColor(
    score: number,
    alpha = 1,
    commended = false
): string {
    const [l, c, h] = TONES[scoreTone(score, commended)];
    return `oklch(${l} ${c} ${h}${alpha < 1 ? ` / ${alpha}` : ''})`;
}

/** "High · 60". */
export const scoreText = (score: number) => `${scoreBand(score)} · ${score}`;

/** How many `commendation` events the record has. */
export const commendationCount = (p: {
    events?: readonly { type: string }[];
}) => (p.events ?? []).filter((e) => e.type === 'commendation').length;

/** "Honor" or "Honors", for a count of commendations (Jade, 2026-12-21). */
export const honorsUnit = (count: number) => (count === 1 ? 'Honor' : 'Honors');

/** "1 Honor", "2 Honors". */
export const honorsText = (count: number) => `${count} ${honorsUnit(count)}`;

/**
 * The score bar's two parts, `label · value`, the only place its wording is defined:
 * "Harm level · 30 Moderate", "Harm level · 0 Neutral", or "Commended · 2 Honors" when the score
 * is 0 and the record has commendations (Jade, 2026-12-21: "it should say 'Commended - # Honors'
 * instead of harm level"). `aria` is the same text for screen readers and the tooltip.
 */
export function scoreBarText(
    score: number,
    commendations = 0
): { label: string; value: string; aria: string } {
    if (score === 0 && commendations > 0) {
        const value = honorsText(commendations);
        return {
            label: COMMENDED_LABEL,
            value,
            aria: `${COMMENDED_LABEL} · ${value}. No ${SCORE_LABEL.toLowerCase()} in the record.`,
        };
    }
    const band = scoreBand(score);
    return {
        label: SCORE_SHORT_LABEL,
        value: `${score} ${band}`,
        aria: `${SCORE_LABEL}: ${band}, ${score} out of ${MAX_SCORE}`,
    };
}

/** An incident's points by the worst harm its source describes. */
export const HARM_POINTS: Record<Harm, number> = {
    death: 60,
    'serious-injury': 45,
    sexual: 45,
    injury: 30,
    'animal-cruelty': 30, // Jade, 2026-12-21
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
export { isIncident };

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
    /** Incidents without a harm or kind: the score can't see them until they're tagged. */
    untagged: number;
    /**
     * Outcomes (events, case status, employment) not tied to an incident: on a profile with
     * several incidents, the ones without an `incident` link. Not shown as proof; link them in
     * the admin editor.
     */
    unlinked: number;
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

/** One outcome as evidence: an event's type, a case status or a separation. */
type Evidence = string;

/**
 * What a set of outcomes says. Established: a conviction, plea, sentence, firing,
 * decertification or settlement; or a case that ended without a conviction (the act is usually
 * undisputed, its legality wasn't). Alleged: the only outcomes are pending (investigation,
 * charged, indicted, a mistrial). Undefined: no outcome that decides anything.
 */
export function confirmationFrom(
    evidence: Evidence[]
): Confirmation | undefined {
    if (
        evidence.some(
            (x) =>
                ESTABLISHING_EVENTS[x] ||
                ESTABLISHING_CASE.has(x as CaseStatus) ||
                ESTABLISHING_SEPARATIONS.has(x)
        )
    )
        return 'established';
    if (
        evidence.some(
            (x) => CLEARING_EVENTS.has(x) || CLEARING_CASE.has(x as CaseStatus)
        )
    )
        return 'established';
    if (
        evidence.some(
            (x) => PENDING_EVENTS.has(x) || PENDING_CASE.has(x as CaseStatus)
        )
    )
        return 'alleged';
    return undefined;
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
 *      45, sexual violence 45, injury 30, animal cruelty 30, threat 15, none 0) and its kind
 *      points (failure to protect 20, abuse of power 20, dishonesty 15, corruption 15, violence
 *      0, other 0).
 *   2. Several incidents add up; the total is capped at 100.
 *   3. Convictions, pleas, sentences, firings, decertification, settlements and lawsuits add
 *      nothing. They show as proof labels on the incident they belong to.
 *   4. An incident counts in full when established, at half (rounded up) when alleged, from its
 *      own outcomes (confirmationFrom()). An event's `confirmation` overrides that.
 * Which outcomes are an incident's own (a public page about a real person must never put one
 * matter's acquittal next to another matter's incident):
 *   - an outcome event linked to it with `incident` (the incident's date);
 *   - when the profile has exactly one incident and no outcome is linked: every outcome event;
 *   - when the profile has exactly one incident: the case status and employment (they can't be
 *     linked);
 *   - an outcome event that carries the harm or kind is its own incident, and its own proof.
 * Any other outcome is unlinked: it's no proof label and can't establish an incident. When the
 * unlinked outcomes are only pending (nothing resolved), an incident with no outcomes of its own
 * counts as alleged, as it did before links existed, so a missing link never raises a score.
 */
export function recordScore(
    p: Pick<ProfileRecord, 'events' | 'employment' | 'caseStatus'>
): RecordScore {
    const events = p.events ?? [];
    const incidents = events
        .map((e, i) => ({ e, i }))
        .filter(({ e }) => isIncident(e))
        .sort((a, b) => a.e.date.localeCompare(b.e.date) || a.i - b.i);
    const tagged = incidents.filter(({ e }) => e.harm || e.kind);
    const single = incidents.length === 1 ? incidents[0].i : undefined;
    const anyLinked = events.some((e) => !isIncident(e) && e.incident);

    const proof = new Map<number, string[]>(tagged.map(({ i }) => [i, []]));
    const evidence = new Map<number, Evidence[]>(
        tagged.map(({ i }) => [i, []])
    );
    const unlinked: Evidence[] = [];

    /** Gives an outcome to its incident, or to the unlinked pile when it has none. */
    const add = (
        at: number | undefined,
        kind: Evidence,
        text: string | undefined
    ) => {
        if (at === undefined) return void unlinked.push(kind);
        // An outcome linked to an untagged incident: it's that incident's, which scores nothing.
        if (!proof.has(at)) return;
        evidence.get(at)!.push(kind);
        const list = proof.get(at)!;
        if (text && !list.includes(text)) list.push(text);
    };

    events.forEach((e, i) => {
        const text = eventProof(e);
        if (isIncident(e)) {
            if (text) add(i, e.type, text);
            return;
        }
        if (!text) return;
        const linked = e.incident
            ? incidents.find(({ e: o }) => o.date === e.incident)?.i
            : undefined;
        add(e.incident ? linked : anyLinked ? undefined : single, e.type, text);
    });
    const cs = p.caseStatus;
    if (cs && cs.value !== 'none')
        add(single, cs.value, CASE_STATUSES[cs.value].toLowerCase());
    const emp = p.employment;
    if (
        emp?.employed === 'no' &&
        emp.separation &&
        ESTABLISHING_SEPARATIONS.has(emp.separation)
    )
        add(single, emp.separation, SEPARATIONS[emp.separation].toLowerCase());

    const unlinkedPending = confirmationFrom(unlinked) === 'alleged';

    const items: ScoreItem[] = tagged.map(({ e, i }) => {
        const { points: full, reason } = incidentPoints(e);
        const confirmed: Confirmation =
            e.confirmation ??
            confirmationFrom(evidence.get(i)!) ??
            (unlinkedPending ? 'alleged' : 'established');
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
            proof: proof.get(i)!,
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
        untagged: incidents.length - tagged.length,
        unlinked: unlinked.length,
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
