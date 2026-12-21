import { ExternalLink } from 'lucide-react';
import { cn } from 'cn';

import {
    SideCard,
    SideCardHeader,
    SideCardNote,
    SideCardStatus,
} from '@/components/side-card';
import { formatDate, siteName, type Profile } from '@/lib/profiles';
import {
    HARM_POINTS,
    KIND_POINTS,
    MAX_SCORE,
    SCORE_LABEL,
    SCORE_SHORT_LABEL,
    COMMENDED_LABEL,
    hasCommendation,
    recordScore,
    scoreBarText,
    scoreColor,
    scoreWord,
    type RecordScore,
} from '@/lib/record-score';

/**
 * The score as a small pill tinted grey, yellow or red by band (`scoreTone()`), like the admin's status
 * pills: "Documented harm · High 80" (or "Harm level · High 80" with `short`). The text keeps
 * the theme's foreground on a subtle tint, so its contrast holds in light and dark; the band word
 * means color is never the only signal. With `href` it's a link (to the breakdown).
 * Public cards and pages show it while SHOW_RECORD_SCORE_PUBLICLY is on.
 */
export function RecordScoreBadge({
    score,
    commendations = 0,
    short = false,
    href,
    className,
}: {
    score: number;
    /** How many commendations the record has: at 0 it's green, "Commended · 2 Honors". */
    commendations?: number;
    short?: boolean;
    href?: string;
    className?: string;
}) {
    const commended = commendations > 0;
    const bar = scoreBarText(score, commendations);
    const praised = bar.label === COMMENDED_LABEL;
    const label = praised ? bar.label : short ? SCORE_SHORT_LABEL : SCORE_LABEL;
    const value = praised ? bar.value : `${scoreWord(score)} ${score}`;
    const props = {
        className: cn(
            'inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium text-foreground tabular-nums',
            href &&
                'relative z-10 underline-offset-4 outline-ring hover:underline focus-visible:outline-3',
            className
        ),
        style: {
            backgroundColor: scoreColor(score, 0.15, commended),
            borderColor: scoreColor(score, 1, commended),
        },
        title: short || praised ? bar.aria : undefined,
    };
    const text = (
        <>
            {short && !praised && (
                <span className="sr-only">{SCORE_LABEL}</span>
            )}
            <span aria-hidden={(short && !praised) || undefined}>{label}</span>
            <span aria-hidden> · </span>
            {!praised && <span className="sr-only">: </span>}
            {value}
        </>
    );
    return href ? (
        <a href={href} {...props}>
            {text}
        </a>
    ) : (
        <span {...props}>{text}</span>
    );
}

/** A dot in the score's color. Decorative: the band word and number always show beside it. */
export function ScoreDot({
    score,
    commended = false,
    className,
}: {
    score: number;
    commended?: boolean;
    className?: string;
}) {
    return (
        <span
            aria-hidden
            className={cn(
                'inline-block size-2.5 shrink-0 rounded-full',
                className
            )}
            style={{ backgroundColor: scoreColor(score, 1, commended) }}
        />
    );
}

/**
 * A bar filled to the score, in its color. Decorative, like ScoreDot. At 0 with a commendation
 * the empty track is tinted green, so the bar reads green without filling it (a full bar would
 * look like 100).
 */
export function ScoreMeter({
    score,
    commended = false,
}: {
    score: number;
    commended?: boolean;
}) {
    const green = commended && score === 0;
    return (
        <span
            aria-hidden
            className="block h-2 w-full overflow-hidden rounded-full bg-muted"
            style={
                green
                    ? { backgroundColor: scoreColor(0, 0.45, true) }
                    : undefined
            }
        >
            <span
                className="block h-full rounded-full"
                style={{
                    width: `${(Math.min(score, MAX_SCORE) / MAX_SCORE) * 100}%`,
                    backgroundColor: scoreColor(score),
                }}
            />
        </span>
    );
}

/**
 * The score with one line per incident: its date, points (and the halving when alleged), reason,
 * proof labels and source. Never says more than the sources do.
 */
export function RecordScoreBreakdown({
    profile,
    score = recordScore(profile),
    admin = false,
}: {
    profile: Pick<Profile, 'events' | 'employment' | 'caseStatus'>;
    score?: RecordScore;
    /** The admin version: says how to fix untagged incidents, and shows overrides. */
    admin?: boolean;
}) {
    const commended = hasCommendation(profile);
    return (
        <SideCard labelledBy="record-score">
            <SideCardHeader
                id="record-score"
                title={SCORE_LABEL}
                status={
                    <SideCardStatus
                        dot={
                            <ScoreDot
                                score={score.score}
                                commended={commended}
                                className="size-3.5"
                            />
                        }
                        word={scoreWord(score.score, commended)}
                        value={score.score}
                        unit={`/ ${MAX_SCORE}`}
                    />
                }
            />
            <ScoreMeter score={score.score} commended={commended} />
            <p className="text-sm">
                Counts only documented incidents from the cited sources below.
                It’s not a prediction.
            </p>
            <SideCardNote>
                Points come only from incidents (what the person did).
                Convictions, firings and settlements add none; they show as
                proof. An incident only alleged so far counts at half weight.
                {score.raw > MAX_SCORE &&
                    ` The lines add up to ${score.raw}; the score stops at ${MAX_SCORE}.`}
            </SideCardNote>
            {commended && (
                <p className="text-sm">
                    {score.score === 0
                        ? 'Commended: the record includes a sourced commendation (see the timeline). '
                        : 'The record also includes a sourced commendation (see the timeline). '}
                    Commendations add nothing to the score.
                </p>
            )}
            <details className="text-sm">
                <summary className="cursor-pointer underline underline-offset-4">
                    How this is calculated
                </summary>
                <ul className="mt-2 flex list-disc flex-col gap-1 ps-5 text-muted-foreground">
                    <li>
                        Each incident counts once, by the worst harm its source
                        describes: death {HARM_POINTS.death}, serious injury or
                        sexual violence {HARM_POINTS['serious-injury']}, injury{' '}
                        {HARM_POINTS.injury}, animal cruelty{' '}
                        {HARM_POINTS['animal-cruelty']}, threat{' '}
                        {HARM_POINTS.threat}. Or by its kind when that’s more:
                        failure to protect or abuse of power{' '}
                        {KIND_POINTS['abuse-of-power']}, dishonesty or
                        corruption {KIND_POINTS.dishonesty}.
                    </li>
                    <li>Several incidents add up, to at most {MAX_SCORE}.</li>
                    <li>
                        Convictions, pleas, firings, settlements and lawsuits
                        add nothing. They show next to the incident as proof,
                        only when the record ties them to that incident.
                    </li>
                    <li>
                        An incident counts in full when it’s established (a
                        conviction, plea, firing, settlement, or no open case)
                        and at half while it’s only alleged (charged or under
                        investigation). An acquittal doesn’t lower it: the act
                        is usually not in dispute, its legality was.
                    </li>
                    <li>
                        Bands: 0 Neutral, 1-29 Low, 30-59 Moderate, 60-79 High,
                        80-100 Severe. At 0, a sourced commendation (exceptional
                        work, community service or another honorable mention)
                        shows as Commended.
                    </li>
                </ul>
            </details>
            {admin && score.untagged > 0 && (
                <p className="text-sm">
                    {score.untagged === 1
                        ? '1 incident has'
                        : `${score.untagged} incidents have`}{' '}
                    no harm or kind yet, so the score doesn’t count{' '}
                    {score.untagged === 1 ? 'it' : 'them'}. Set them in Edit.
                </p>
            )}
            {admin && score.unlinked > 0 && (
                <p className="text-sm">
                    {score.unlinked === 1
                        ? '1 outcome isn’t'
                        : `${score.unlinked} outcomes aren’t`}{' '}
                    linked to an incident, so{' '}
                    {score.unlinked === 1 ? 'it' : 'they'} show no proof and
                    can’t establish an incident. In Edit, set each outcome’s
                    “Linked incident”.
                </p>
            )}
            {score.items.length === 0 ? (
                <p className="text-sm">
                    No documented incident in the record adds points.
                </p>
            ) : (
                <ol className="flex flex-col divide-y">
                    {score.items.map((item, i) => (
                        <li
                            key={i}
                            className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-sm"
                        >
                            <span className="w-10 shrink-0 font-semibold tabular-nums">
                                {item.points > 0
                                    ? `+${item.points}`
                                    : item.points}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="font-medium">
                                    {item.label}
                                </span>
                                {item.date && (
                                    <span className="text-muted-foreground">
                                        {' '}
                                        · {formatDate(item.date)}
                                    </span>
                                )}
                                <span className="block text-muted-foreground">
                                    {item.reason}
                                    {admin &&
                                        item.overridden &&
                                        ` (confirmation set by hand)`}
                                    {item.url && (
                                        <>
                                            {' · '}
                                            <a
                                                href={item.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="underline underline-offset-4"
                                            >
                                                {siteName(item.url)}
                                                <ExternalLink
                                                    aria-hidden
                                                    className="ms-0.5 inline size-3.5 align-baseline"
                                                />
                                                <span className="sr-only">
                                                    {' '}
                                                    (opens in a new tab)
                                                </span>
                                            </a>
                                        </>
                                    )}
                                </span>
                                {item.proof.length > 0 && (
                                    <span className="mt-1 flex flex-wrap gap-1">
                                        <span className="sr-only">Proof: </span>
                                        {item.proof.map((label) => (
                                            <span
                                                key={label}
                                                className="rounded-full border border-control px-2 py-0.5 text-xs"
                                            >
                                                {label}
                                            </span>
                                        ))}
                                    </span>
                                )}
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </SideCard>
    );
}
