'use client';

// /admin: every profile, drafts first, then changes waiting on published profiles, then the
// published ones and the rejected ones, with a search.
import { useCallback, useMemo, useState } from 'react';
import { Button } from '@/components/atoms/button';
import { ProfileCard } from '@/components/profile-card';
import { RecordScoreBadge } from '@/components/record-score-view';
import { ROLES } from '@/lib/profile-data';
import { useAdmin } from './admin-session';
import {
    loadProfileSummaries,
    loadRevisionIds,
    useFileMissing,
    useLoad,
    type ProfileSummary,
} from './admin-data';
import { Notice, StatusBadge, TextField, formatWhen } from './ui';

/**
 * One profile as a card, like the home page's "Recently added", linking to its admin page, with
 * its status, any changes waiting, its date, and a warning when its headshot isn't on the site.
 */
function Row({
    profile,
    note,
    pending,
}: {
    profile: ProfileSummary;
    note: string;
    pending?: boolean;
}) {
    const noPhoto = useFileMissing(
        profile.image ? `/profiles/${profile.image}` : ''
    );
    return (
        <li>
            <ProfileCard
                profile={{
                    ...profile,
                    name: profile.name || profile.id,
                    // A headshot that isn't merged yet shows as the default picture.
                    image: noPhoto ? '' : profile.image,
                }}
                href={`/admin/profiles/${profile.id}`}
                linkDepartment={false}
            >
                <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={profile.status} />
                    {pending && (
                        <StatusBadge status="draft" label="Changes waiting" />
                    )}
                    {noPhoto && (
                        <StatusBadge status="draft" label="Headshot missing" />
                    )}
                    <RecordScoreBadge score={profile.score.score} short />
                </p>
                {note && (
                    <p className="mt-1 text-xs text-muted-foreground">{note}</p>
                )}
            </ProfileCard>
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
                <ul className="grid gap-3 sm:grid-cols-2">{children}</ul>
            )}
        </section>
    );
}

const matches = (p: ProfileSummary, query: string) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = [p.name, p.id, p.position, p.department, ROLES[p.role]?.label]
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
                    hint="Name, id, position or department"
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
                                note={
                                    p.meta.updatedAt
                                        ? `Updated ${formatWhen(p.meta.updatedAt)}`
                                        : ''
                                }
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
