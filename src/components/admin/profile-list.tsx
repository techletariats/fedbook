'use client';

// /admin: every profile, drafts first, then changes waiting on published profiles, then the
// published ones and the rejected ones, with a search.
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import { ROLES } from '@/lib/profile-data';
import { useAdmin } from './admin-session';
import {
    loadProfileSummaries,
    loadRevisionIds,
    useLoad,
    type ProfileSummary,
} from './admin-data';
import { Notice, StatusBadge, TextField, formatWhen } from './ui';

function Row({
    profile,
    note,
    pending,
}: {
    profile: ProfileSummary;
    note: string;
    pending?: boolean;
}) {
    return (
        <li>
            <Link
                href={`/admin/profiles/${profile.id}`}
                className="group flex min-h-14 items-center gap-3 rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10 hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium underline underline-offset-4">
                            {profile.name || profile.id}
                        </span>
                        <StatusBadge status={profile.status} />
                        {pending && (
                            <StatusBadge
                                status="draft"
                                label="Changes waiting"
                            />
                        )}
                    </span>
                    <span className="text-sm text-muted-foreground">
                        {[
                            ROLES[profile.role]?.label,
                            profile.title,
                            profile.department,
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                    {note && (
                        <span className="text-xs text-muted-foreground">
                            {note}
                        </span>
                    )}
                </span>
                <ChevronRight
                    aria-hidden
                    className="size-5 shrink-0 text-muted-foreground group-hover:text-foreground"
                />
            </Link>
        </li>
    );
}

function Section({
    id,
    title,
    empty,
    children,
    count,
}: {
    id: string;
    title: string;
    empty: string;
    count: number;
    children: React.ReactNode;
}) {
    return (
        <section aria-labelledby={id} className="flex flex-col gap-3">
            <h2 id={id} className="font-heading text-lg font-semibold">
                {title}{' '}
                <span className="font-normal text-muted-foreground">
                    ({count})
                </span>
            </h2>
            {count === 0 ? (
                <p className="text-sm text-muted-foreground">{empty}</p>
            ) : (
                <ul className="flex flex-col gap-2">{children}</ul>
            )}
        </section>
    );
}

const matches = (p: ProfileSummary, query: string) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = [p.name, p.id, p.title, p.department, ROLES[p.role]?.label]
        .join(' ')
        .toLowerCase();
    return words.every((w) => hay.includes(w));
};

export function ProfileList() {
    const { authorized, refresh } = useAdmin();
    const [refreshed, setRefreshed] = useState<'' | 'busy' | 'ok' | 'failed'>(
        ''
    );
    const load = useCallback(async () => {
        const options = await authorized();
        const [profiles, revisions] = await Promise.all([
            loadProfileSummaries(options),
            loadRevisionIds(options),
        ]);
        return { profiles, revisions };
    }, [authorized]);
    const { data, error, loading } = useLoad(load);
    const [query, setQuery] = useState('');

    const groups = useMemo(() => {
        const profiles = (data?.profiles ?? []).filter((p) =>
            matches(p, query)
        );
        const pending = new Map(
            (data?.revisions ?? []).map((r) => [r.id, r.createdAt])
        );
        const newest = (a: ProfileSummary, b: ProfileSummary) =>
            (b.meta.updatedAt ?? '').localeCompare(a.meta.updatedAt ?? '');
        return {
            pending,
            drafts: profiles.filter((p) => p.status === 'draft').sort(newest),
            changes: profiles.filter(
                (p) => p.status === 'published' && pending.has(p.id)
            ),
            published: profiles
                .filter((p) => p.status === 'published')
                .sort((a, b) => a.name.localeCompare(b.name)),
            rejected: profiles
                .filter((p) => p.status === 'rejected')
                .sort(newest),
        };
    }, [data, query]);

    return (
        <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8">
            <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="font-heading text-2xl font-semibold tracking-tight">
                        Profiles
                    </h1>
                    <Button
                        variant="outline"
                        size="lg"
                        className="min-h-10"
                        disabled={refreshed === 'busy'}
                        onClick={async () => {
                            setRefreshed('busy');
                            setRefreshed((await refresh()) ? 'ok' : 'failed');
                        }}
                    >
                        {refreshed === 'busy'
                            ? 'Refreshing…'
                            : 'Refresh the live site'}
                    </Button>
                </div>
                {refreshed === 'ok' && (
                    <Notice tone="success">
                        The live site reloads everything from the database on
                        its next visit.
                    </Notice>
                )}
                {refreshed === 'failed' && (
                    <Notice tone="error">
                        Couldn’t refresh the live site. It catches up within the
                        hour.
                    </Notice>
                )}
                <TextField
                    label="Search profiles"
                    type="search"
                    value={query}
                    onChange={setQuery}
                    hint="Name, id, title or department"
                    className="max-w-md"
                />
            </div>

            {error && (
                <Notice tone="error" title="Couldn’t load profiles">
                    {error}
                </Notice>
            )}
            {loading && !data && (
                <p role="status" className="text-sm text-muted-foreground">
                    Loading profiles…
                </p>
            )}

            {data && (
                <>
                    <Section
                        id="drafts"
                        title="Drafts to review"
                        count={groups.drafts.length}
                        empty={
                            query
                                ? 'No drafts match.'
                                : 'No drafts. New people show up here when they’re added.'
                        }
                    >
                        {groups.drafts.map((p) => (
                            <Row
                                key={p.id}
                                profile={p}
                                note={`Added ${formatWhen(p.meta.createdAt)}`}
                            />
                        ))}
                    </Section>
                    {(groups.changes.length > 0 || groups.pending.size > 0) && (
                        <Section
                            id="changes"
                            title="Changes to published profiles"
                            count={groups.changes.length}
                            empty="No changes match."
                        >
                            {groups.changes.map((p) => (
                                <Row
                                    key={p.id}
                                    profile={p}
                                    pending
                                    note={`Proposed ${formatWhen(groups.pending.get(p.id))}`}
                                />
                            ))}
                        </Section>
                    )}
                    <Section
                        id="published"
                        title="Published"
                        count={groups.published.length}
                        empty={
                            query ? 'No published profiles match.' : 'None yet.'
                        }
                    >
                        {groups.published.map((p) => (
                            <Row
                                key={p.id}
                                profile={p}
                                pending={groups.pending.has(p.id)}
                                note=""
                            />
                        ))}
                    </Section>
                    {groups.rejected.length > 0 && (
                        <Section
                            id="rejected"
                            title="Rejected"
                            count={groups.rejected.length}
                            empty=""
                        >
                            {groups.rejected.map((p) => (
                                <Row
                                    key={p.id}
                                    profile={p}
                                    note={`Updated ${formatWhen(p.meta.updatedAt)}`}
                                />
                            ))}
                        </Section>
                    )}
                </>
            )}
        </div>
    );
}
