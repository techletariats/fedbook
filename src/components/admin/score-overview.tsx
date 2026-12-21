'use client';

// /admin/scores: every profile's Record score (shown as SCORE_LABEL) in one list, so Jade can review them all at once
// (Jade, 2026-12-20). Admin-only page. Sortable by score, name or role; each row
// has the top reasons and links to the profile's admin page, where the full breakdown is.
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';

import { ROLES, standingParts } from '@/lib/profile-data';
import {
    SCORE_LABEL,
    commendationCount,
    hasCommendation,
    scoreBarText,
    scoreColor,
    scoreWord,
    topReasons,
} from '@/lib/record-score';
import { useAdmin } from './admin-session';
import {
    loadProfileSummaries,
    useLoad,
    type ProfileSummary,
} from './admin-data';
import { Notice, SelectField, StatusBadge } from './ui';

type Sort = 'score-desc' | 'score-asc' | 'name' | 'untagged' | 'unlinked';

const SORTS: { value: Sort; label: string }[] = [
    { value: 'score-desc', label: 'Highest score first' },
    { value: 'score-asc', label: 'Lowest score first' },
    { value: 'name', label: 'Name, A to Z' },
    { value: 'untagged', label: 'Untagged incidents first' },
    { value: 'unlinked', label: 'Unlinked outcomes first' },
];

const ORDER: Record<Sort, (a: ProfileSummary, b: ProfileSummary) => number> = {
    'score-desc': (a, b) =>
        b.score.score - a.score.score || a.name.localeCompare(b.name),
    'score-asc': (a, b) =>
        a.score.score - b.score.score || a.name.localeCompare(b.name),
    name: (a, b) => a.name.localeCompare(b.name),
    untagged: (a, b) =>
        b.score.untagged - a.score.untagged || b.score.score - a.score.score,
    unlinked: (a, b) =>
        b.score.unlinked - a.score.unlinked || b.score.score - a.score.score,
};

export function ScoreOverview() {
    const { authorized } = useAdmin();
    const load = useCallback(
        async () => loadProfileSummaries(await authorized()),
        [authorized]
    );
    const { data, error, loading } = useLoad(load);
    const [sort, setSort] = useState<Sort>('score-desc');
    const [role, setRole] = useState('');

    const rows = useMemo(
        () =>
            (data ?? [])
                .filter((p) => !role || p.role === role)
                .sort(ORDER[sort]),
        [data, sort, role]
    );

    return (
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
            <div className="flex flex-col gap-2">
                <h1 className="font-heading text-2xl font-semibold tracking-tight">
                    {SCORE_LABEL} scores
                </h1>
                <p className="max-w-prose text-sm text-muted-foreground">
                    Calculated from each profile’s sourced incidents, never set
                    by hand. Convictions, firings and settlements add no points;
                    they decide whether an incident counts in full or at half
                    (only alleged). Open a profile for every line and its
                    source; change a score by fixing the record (an incident’s
                    harm, kind or confirmation).
                </p>
            </div>
            <div className="grid gap-4 sm:max-w-xl sm:grid-cols-2">
                <SelectField
                    label="Sort"
                    value={sort}
                    onChange={(v) => setSort(v as Sort)}
                    options={SORTS}
                />
                <SelectField
                    label="Role"
                    value={role}
                    onChange={setRole}
                    options={[
                        { value: '', label: 'Every role' },
                        ...Object.entries(ROLES).map(([value, r]) => ({
                            value,
                            label: r.label,
                        })),
                    ]}
                />
            </div>

            {error && (
                <Notice tone="error" title="Couldn’t load profiles">
                    {error}
                </Notice>
            )}
            {loading && !data && (
                <p role="status" className="text-sm text-muted-foreground">
                    Loading scores…
                </p>
            )}
            {data && (
                <>
                    <p role="status" className="text-sm text-muted-foreground">
                        {rows.length}{' '}
                        {rows.length === 1 ? 'profile' : 'profiles'}
                    </p>
                    <ol className="flex flex-col gap-2">
                        {rows.map((p) => {
                            const reasons = topReasons(p.score);
                            const commended = hasCommendation(p);
                            const word = scoreWord(p.score.score, commended);
                            return (
                                <li
                                    key={p.id}
                                    className="flex gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10"
                                >
                                    <span
                                        className="flex w-20 shrink-0 flex-col items-center justify-center self-start rounded-md border py-1 text-center font-heading text-2xl font-semibold text-foreground tabular-nums"
                                        style={{
                                            backgroundColor: scoreColor(
                                                p.score.score,
                                                0.15,
                                                commended
                                            ),
                                            borderColor: scoreColor(
                                                p.score.score,
                                                1,
                                                commended
                                            ),
                                        }}
                                        aria-label={
                                            scoreBarText(
                                                p.score.score,
                                                commendationCount(p)
                                            ).aria
                                        }
                                    >
                                        {p.score.score}
                                        <span className="font-sans text-xs font-medium">
                                            {word}
                                        </span>
                                    </span>
                                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                            <Link
                                                href={`/admin/profiles/${p.id}`}
                                                className="font-medium underline underline-offset-4"
                                            >
                                                {p.name || p.id}
                                            </Link>
                                            {p.status !== 'published' && (
                                                <StatusBadge
                                                    status={p.status}
                                                />
                                            )}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            {standingParts(p).join(' · ')}
                                        </p>
                                        {reasons.length > 0 ? (
                                            <ul className="flex flex-col text-sm">
                                                {reasons.map((r) => (
                                                    <li key={r}>{r}</li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="text-sm">
                                                Nothing in the record adds
                                                points.
                                            </p>
                                        )}
                                        {p.score.untagged > 0 && (
                                            <p className="text-sm text-muted-foreground">
                                                {p.score.untagged} incident
                                                {p.score.untagged === 1
                                                    ? ''
                                                    : 's'}{' '}
                                                without harm or kind
                                            </p>
                                        )}
                                        {p.score.unlinked > 0 && (
                                            <p className="text-sm text-muted-foreground">
                                                {p.score.unlinked} outcome
                                                {p.score.unlinked === 1
                                                    ? ''
                                                    : 's'}{' '}
                                                not linked to an incident
                                            </p>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                </>
            )}
        </div>
    );
}
