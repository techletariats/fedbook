import { ExternalLink } from 'lucide-react';
import { cn } from 'cn';

import { formatDate, siteName, type Profile } from '@/lib/profiles';
import {
    MAX_SCORE,
    RECORD_SCORE_NAME,
    recordScore,
    type RecordScore,
} from '@/lib/record-score';

/**
 * The Record score as a small badge: "Record score 72". Admin-only for now (see
 * SHOW_RECORD_SCORE_PUBLICLY in src/lib/record-score.ts).
 */
export function RecordScoreBadge({
    score,
    className,
}: {
    score: number;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1 rounded-full border border-control px-2 py-0.5 text-xs font-medium tabular-nums',
                className
            )}
        >
            <span className="text-muted-foreground">{RECORD_SCORE_NAME}</span>
            {score}
        </span>
    );
}

/**
 * The score with every line that makes it up, each with its date, points, reason and source.
 * Never says more than the sources do: each line is one event, the case status or employment.
 */
export function RecordScoreBreakdown({
    profile,
    score = recordScore(profile),
}: {
    profile: Pick<Profile, 'events' | 'employment' | 'caseStatus'>;
    score?: RecordScore;
}) {
    return (
        <section
            aria-labelledby="record-score"
            className="flex flex-col gap-3 rounded-xl border p-4"
        >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                    id="record-score"
                    className="font-heading text-lg font-semibold"
                >
                    {RECORD_SCORE_NAME}
                </h2>
                <p className="font-heading text-3xl font-semibold tabular-nums">
                    {score.score}
                    <span className="text-base font-normal text-muted-foreground">
                        {' '}
                        / {MAX_SCORE}
                    </span>
                </p>
            </div>
            <p className="text-sm text-muted-foreground">
                Calculated only from the sourced record: timeline events, case
                status and employment.
                {score.raw > MAX_SCORE &&
                    ` The lines add up to ${score.raw}; the score stops at ${MAX_SCORE}.`}
            </p>
            {score.untagged > 0 && (
                <p className="text-sm">
                    {score.untagged === 1
                        ? '1 incident has'
                        : `${score.untagged} incidents have`}{' '}
                    no harm or kind yet, so the score doesn’t count{' '}
                    {score.untagged === 1 ? 'it' : 'them'}. Set them in Edit.
                </p>
            )}
            {score.items.length === 0 ? (
                <p className="text-sm">Nothing in the record adds points.</p>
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
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}
