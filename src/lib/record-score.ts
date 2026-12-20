// The Record score (Jade, 2026-12-20): 0 to 100, calculated only from a profile's sourced record
// (its timeline events, case status and employment). Never set by hand. Every point comes with a
// reason and the source link of the event it's from, so the score is explainable line by line.
// The full rubric is in Documentation/Profile Data - Fields and Sourcing Rules.md ("Record score").
//
// ADMIN-ONLY for now: the admin pages show it; the public pages show it only when
// SHOW_RECORD_SCORE_PUBLICLY is true. Pure and dependency-free (Node runs it too), so use only
// erasable TypeScript.
import {
    CASE_STATUSES,
    EVENT_KINDS,
    EVENT_TYPES,
    HARMS,
    SEPARATIONS,
    type CaseStatus,
    type EventKind,
    type Harm,
    type ProfileRecord,
    type TimelineEvent,
} from './profile-data.ts';

/** The one switch for showing the score on the public site. Off until Jade says otherwise. */
export const SHOW_RECORD_SCORE_PUBLICLY = false;

export const RECORD_SCORE_NAME = 'Record score';
export const MAX_SCORE = 100;

/** 1. Conduct: the worst harm an event's source describes. Heaviest weight. */
export const HARM_POINTS: Record<Harm, number> = {
    death: 40,
    'serious-injury': 32,
    sexual: 32,
    injury: 22,
    threat: 10,
    none: 0,
};

/**
 * 1. Conduct, by kind, for conduct without physical harm (or more than its harm): failing to
 * protect the public and abusing power weigh next, then dishonesty and corruption. An event's
 * conduct points are the larger of its harm and its kind.
 */
export const KIND_POINTS: Record<EventKind, number> = {
    violence: 15,
    'abuse-of-power': 20,
    'failure-to-protect': 20,
    dishonesty: 15,
    corruption: 15,
    other: 0,
};

/** 2. The strongest outcome the record reaches. */
export const OUTCOME_POINTS = {
    convicted: 30,
    pleaded: 26,
    charged: 15,
    investigation: 5,
} as const;

type Outcome = keyof typeof OUTCOME_POINTS;

/** 3. Repeat incidents: each conduct event after the worst one. */
export const REPEAT_POINTS = 5;
export const REPEAT_MAX = 15;

/** 4. How they left the job. Resigning or retiring doesn't count. */
export const SEPARATION_POINTS = {
    fired: 10,
    discharged: 10,
    decertified: 12,
} as const;

/**
 * 5. Civil cases: settlements and judgments by amount, all of them together at most CIVIL_MAX.
 * A lawsuit alone adds nothing: it's an allegation, and the record doesn't say whether they're
 * the one sued or the one suing (a governor suing the federal government).
 */
export const CIVIL_MAX = 15;

/** Points for one settlement or judgment, by its amount in dollars. */
export function settlementPoints(amount: number | undefined): number {
    if (amount === undefined) return 3;
    if (amount >= 5_000_000) return 15;
    if (amount >= 1_000_000) return 10;
    if (amount >= 100_000) return 6;
    return 3;
}

const OUTCOME_OF: Partial<Record<string, Outcome>> = {
    convicted: 'convicted',
    'pleaded-guilty': 'pleaded',
    'pleaded-no-contest': 'pleaded',
    sentenced: 'convicted',
    charged: 'charged',
    indicted: 'charged',
    investigation: 'investigation',
};

const CASE_OUTCOME: Partial<Record<CaseStatus, Outcome>> = {
    convicted: 'convicted',
    'pleaded-guilty': 'pleaded',
    'pleaded-no-contest': 'pleaded',
    charged: 'charged',
    indicted: 'charged',
    mistrial: 'charged',
    'under-investigation': 'investigation',
};

/** Outcomes that end a case without a conviction. */
const CLEARING = new Set(['acquitted', 'charges-dropped', 'cleared']);

const RANK: Outcome[] = ['investigation', 'charged', 'pleaded', 'convicted'];

export interface ScoreItem {
    /** YYYY-MM-DD of the event, or of the case status or employment; "" when there's none. */
    date: string;
    /** What it's for: "Incident", "Case status: Convicted". */
    label: string;
    points: number;
    reason: string;
    /** The source of the fact, when there is one. */
    url?: string;
    /** The event's place in profile.events, when it's from an event. */
    event?: number;
}

export interface RecordScore {
    score: number;
    /** Before the cap at 100. */
    raw: number;
    /** Every line that added (or took away) points, biggest first. */
    items: ScoreItem[];
    /** Conduct events without a harm or kind: the score can't see them until they're tagged. */
    untagged: number;
}

const conductPoints = (e: TimelineEvent) =>
    Math.max(
        e.harm ? HARM_POINTS[e.harm] : 0,
        e.kind ? KIND_POINTS[e.kind] : 0
    );

const conductReason = (e: TimelineEvent) =>
    [
        e.harm && `harm: ${HARMS[e.harm]}`,
        e.kind && `kind: ${EVENT_KINDS[e.kind]}`,
    ]
        .filter(Boolean)
        .join(', ');

/** Event types whose descriptions describe conduct, for counting what's still untagged. */
const CONDUCT_TYPES = new Set(['incident']);

/**
 * The Record score for a profile, with its breakdown. Rubric:
 *   1. Conduct (0-40): the event with the most points from its `harm` or `kind`.
 *   2. Outcome (0-30): the strongest stage the record reaches: convicted (30, a sentence counts as
 *      a conviction), pleaded guilty or no contest (26), charged or indicted (15), under
 *      investigation (5). From events and the case status, whichever is stronger.
 *      Cleared: with no conviction or plea anywhere, a case whose latest step is an acquittal,
 *      dropped charges or a clearing (or a case status saying so) gets no outcome points, and its
 *      conduct points are halved. A pardon or commutation doesn't erase a conviction; on its own
 *      it adds nothing.
 *   3. Repeat incidents (0-15): 5 for each further conduct event with points.
 *   4. Employment (0-12): fired or discharged 10, decertified 12 (the larger of the employment
 *      field and any fired event). Resigned and retired add nothing.
 *   5. Civil (0-15): each settlement or judgment by amount (under $100k 3, $100k+ 6, $1M+ 10,
 *      $5M+ 15; no amount 3), a case status of settled counts 3 when there's no
 *      settlement event. Lawsuits alone add nothing.
 * The total is capped at 100. More harm, a stronger outcome, more incidents, a firing or a bigger
 * settlement never lowers it.
 */
export function recordScore(
    p: Pick<ProfileRecord, 'events' | 'employment' | 'caseStatus'>
): RecordScore {
    const items: ScoreItem[] = [];
    const events = p.events ?? [];
    const label = (e: TimelineEvent) => EVENT_TYPES[e.type] ?? e.type;

    // 2 first: whether the case ended without a conviction changes the conduct points.
    let outcome: { outcome: Outcome; item: ScoreItem } | undefined;
    const consider = (o: Outcome, item: Omit<ScoreItem, 'points'>) => {
        if (!outcome || RANK.indexOf(o) > RANK.indexOf(outcome.outcome))
            outcome = { outcome: o, item: { ...item, points: 0 } };
    };
    events.forEach((e, i) => {
        const o = OUTCOME_OF[e.type];
        if (o)
            consider(o, {
                date: e.date,
                label: label(e),
                reason: '',
                url: e.url,
                event: i,
            });
    });
    const cs = p.caseStatus;
    if (cs && CASE_OUTCOME[cs.value])
        consider(CASE_OUTCOME[cs.value] as Outcome, {
            date: cs.date,
            label: `Case status: ${CASE_STATUSES[cs.value]}`,
            reason: '',
            url: cs.url,
        });

    const resolved =
        outcome?.outcome === 'convicted' || outcome?.outcome === 'pleaded';
    const legal = events.filter(
        (e) =>
            OUTCOME_OF[e.type] || CLEARING.has(e.type) || e.type === 'mistrial'
    );
    const last = legal.reduce<TimelineEvent | undefined>(
        (a, e) => (!a || e.date >= a.date ? e : a),
        undefined
    );
    const clearedBy =
        !resolved && cs && CLEARING.has(cs.value)
            ? {
                  date: cs.date,
                  label: `Case status: ${CASE_STATUSES[cs.value]}`,
                  url: cs.url,
              }
            : !resolved && last && CLEARING.has(last.type)
              ? {
                    date: last.date,
                    label: label(last),
                    url: last.url,
                    event: events.indexOf(last),
                }
              : undefined;

    // 1 and 3: conduct.
    const conduct = events
        .map((e, i) => ({ e, i, points: conductPoints(e) }))
        .filter((c) => c.points > 0)
        .sort(
            (a, b) => b.points - a.points || a.e.date.localeCompare(b.e.date)
        );
    if (conduct.length > 0) {
        const worst = conduct[0];
        const points = clearedBy ? Math.ceil(worst.points / 2) : worst.points;
        items.push({
            date: worst.e.date,
            label: label(worst.e),
            points,
            reason: `Conduct (${conductReason(worst.e)})${clearedBy ? ', halved because the case ended without a conviction' : ''}`,
            url: worst.e.url,
            event: worst.i,
        });
        let repeat = 0;
        for (const c of conduct.slice(1)) {
            const add = Math.min(REPEAT_POINTS, REPEAT_MAX - repeat);
            if (add <= 0) break;
            repeat += add;
            items.push({
                date: c.e.date,
                label: label(c.e),
                points: add,
                reason: `Repeat incident (${conductReason(c.e)})`,
                url: c.e.url,
                event: c.i,
            });
        }
    }

    // 2: outcome.
    if (clearedBy)
        items.push({
            ...clearedBy,
            points: 0,
            reason: 'Case ended without a conviction: no outcome points',
        });
    else if (outcome)
        items.push({
            ...outcome.item,
            points: OUTCOME_POINTS[outcome.outcome],
            reason: `Outcome: ${OUTCOME_REASON[outcome.outcome]}`,
        });

    // 4: employment.
    const emp = p.employment;
    const firedEvent = events.findIndex((e) => e.type === 'fired');
    const fromField =
        emp?.employed === 'no' &&
        emp.separation &&
        emp.separation in SEPARATION_POINTS
            ? SEPARATION_POINTS[
                  emp.separation as keyof typeof SEPARATION_POINTS
              ]
            : 0;
    const fromEvent = firedEvent >= 0 ? SEPARATION_POINTS.fired : 0;
    if (fromField > 0 && fromField >= fromEvent)
        items.push({
            date: emp.date ?? '',
            label: `Employment: ${SEPARATIONS[emp.separation!]}`,
            points: fromField,
            reason: `Left the job: ${SEPARATIONS[emp.separation!].toLowerCase()}`,
            url: emp.url,
        });
    else if (fromEvent > 0) {
        const e = events[firedEvent];
        items.push({
            date: e.date,
            label: label(e),
            points: fromEvent,
            reason: 'Left the job: fired',
            url: e.url,
            event: firedEvent,
        });
    }

    // 5: civil.
    let civil = 0;
    let settlements = 0;
    events.forEach((e, i) => {
        if (e.type !== 'settlement') return;
        settlements++;
        const add = Math.min(settlementPoints(e.amount), CIVIL_MAX - civil);
        if (add <= 0) return;
        civil += add;
        items.push({
            date: e.date,
            label: label(e),
            points: add,
            reason: `Civil: settlement or judgment${e.amount !== undefined ? ` of $${e.amount.toLocaleString('en-US')}` : ' (amount not given)'}`,
            url: e.url,
            event: i,
        });
    });
    if (settlements === 0 && cs?.value === 'settled')
        items.push({
            date: cs.date,
            label: `Case status: ${CASE_STATUSES[cs.value]}`,
            points: settlementPoints(undefined),
            reason: 'Civil: settled (amount not given)',
            url: cs.url,
        });

    const raw = items.reduce((n, i) => n + i.points, 0);
    items.sort((a, b) => b.points - a.points || a.date.localeCompare(b.date));
    return {
        score: Math.min(MAX_SCORE, raw),
        raw,
        items,
        untagged: events.filter(
            (e) => CONDUCT_TYPES.has(e.type) && !e.harm && !e.kind
        ).length,
    };
}

const OUTCOME_REASON: Record<Outcome, string> = {
    convicted: 'convicted',
    pleaded: 'pleaded guilty or no contest',
    charged: 'charged or indicted',
    investigation: 'under investigation',
};

/** The top reasons, for a list: "Conduct (harm: Death) 40 · Outcome: convicted 30". */
export const topReasons = (s: RecordScore, count = 3) =>
    s.items
        .filter((i) => i.points > 0)
        .slice(0, count)
        .map((i) => `${i.reason} +${i.points}`);
