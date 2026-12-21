'use client';

// /admin/profiles/<id>: a draft (or any profile) as the public will see it, rendered with the
// same ProfileView as the profile page, with the actions that apply: edit, approve and publish,
// unpublish, reject, move back to drafts, delete. Changes waiting on a published profile are
// shown here too, with what they change, to approve or discard.
import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ExternalLink } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import { ProfileView } from '@/components/profile-view';
import {
    RecordScoreBadge,
    RecordScoreBreakdown,
} from '@/components/record-score-view';
import { departmentId } from '@/lib/department-data';
import { DEPARTMENTS, PROFILES } from '@/lib/firestore-profiles';
import { getDocument } from '@/lib/firestore-rest';
import { HEADSHOT_PREFIX } from '@/lib/photos';
import { validateProfile, type ProfileRecord } from '@/lib/profile-data';
import { describeDiff, diffProfile } from '@/lib/profile-diff';
import { profilePath } from '@/lib/profiles';
import { commendationCount, recordScore } from '@/lib/record-score';
import {
    ACTIONS,
    actionsFor,
    approveRevisionWrites,
    deleteWrite,
    isPublishStatus,
    nextOrder,
    saveWrite,
    transitionWrite,
    type Action,
} from '@/lib/publication';
import { useAdmin } from './admin-session';
import {
    loadProfile,
    loadProfileSummaries,
    statusOf,
    target,
    usePhotoMissing,
    useLoad,
} from './admin-data';
import { ProfileEditor } from './profile-editor';
import { ConfirmButton, Notice, StatusBadge, formatWhen } from './ui';

const now = () => new Date().toISOString();

const confirmText: Record<
    Action,
    { title: string; body: string; yes: string }
> = {
    approve: {
        title: 'Publish this profile?',
        body: 'It goes live on Fedbook for everyone, in a minute or so.',
        yes: 'Publish',
    },
    unpublish: {
        title: 'Unpublish this profile?',
        body: 'It leaves the public site and goes back to drafts. Nothing is deleted.',
        yes: 'Unpublish',
    },
    reject: {
        title: 'Reject this profile?',
        body: 'It’s hidden from the public and kept under Rejected, where you can move it back to drafts or delete it.',
        yes: 'Reject',
    },
    reopen: {
        title: 'Move back to drafts?',
        body: 'It stays hidden from the public until you publish it.',
        yes: 'Move to drafts',
    },
};

export function ProfileReview({ id }: { id: string }) {
    const admin = useAdmin();
    const router = useRouter();
    const load = useCallback(async () => {
        const options = await admin.authorized();
        const loaded = await loadProfile(id, options);
        if (!loaded) return null;
        const dept = await getDocument(
            target,
            `${DEPARTMENTS}/${departmentId(loaded.profile.department)}`,
            options
        ).catch(() => null);
        const deptStatus = dept?.fields?.publishStatus;
        const summaries = await loadProfileSummaries(options).catch(() => []);
        return {
            ...loaded,
            departments: [...new Set(summaries.map((p) => p.department))]
                .filter(Boolean)
                .sort((a, b) => a.localeCompare(b)),
            departmentStatus:
                dept === null
                    ? ('none' as const)
                    : deptStatus &&
                        'stringValue' in deptStatus &&
                        isPublishStatus(deptStatus.stringValue)
                      ? deptStatus.stringValue
                      : ('published' as const),
        };
    }, [admin, id]);
    const { data, error, loading, reload } = useLoad(load);
    const [editing, setEditing] = useState(false);
    // With changes waiting, the preview opens on them, highlighted.
    const [view, setView] = useState<'current' | 'proposed'>('proposed');
    const [message, setMessage] = useState<{
        tone: 'success' | 'error' | 'warning';
        text: string;
    } | null>(null);
    const messageRef = useRef<HTMLDivElement>(null);

    const photo = data?.profile.image
        ? HEADSHOT_PREFIX + data.profile.image
        : '';
    const photoMissing = usePhotoMissing(photo);

    function say(tone: 'success' | 'error' | 'warning', text: string) {
        setMessage({ tone, text });
        requestAnimationFrame(() => {
            messageRef.current?.focus();
            messageRef.current?.scrollIntoView({ block: 'nearest' });
        });
    }

    async function run(
        label: string,
        build: () => Promise<Parameters<typeof admin.save>[0]>
    ) {
        try {
            const note = await admin.save(await build());
            await reload();
            say(note ? 'warning' : 'success', note ?? label);
        } catch (e) {
            say('error', e instanceof Error ? e.message : String(e));
        }
    }

    if (loading && !data)
        return (
            <Page>
                <p role="status" className="text-sm text-muted-foreground">
                    Loading…
                </p>
            </Page>
        );
    if (error)
        return (
            <Page>
                <Notice tone="error" title="Couldn’t load this profile">
                    {error}
                </Notice>
            </Page>
        );
    if (!data)
        return (
            <Page>
                <h1 className="font-heading text-2xl font-semibold">
                    No profile “{id}”
                </h1>
                <p className="text-sm text-muted-foreground">
                    It may have been deleted.
                </p>
            </Page>
        );

    const { profile, meta, revision } = data;
    const status = statusOf(meta);
    const problems = validateProfile(profile).errors;
    const diff = revision ? diffProfile(profile, revision.profile) : undefined;
    const changes = diff ? describeDiff(diff) : [];
    const withChanges = !!revision && view === 'proposed';
    const shown: ProfileRecord = withChanges ? revision.profile : profile;

    /** Shows the changes in the preview and moves to the one a line points to. */
    function showChange(anchor: string) {
        setView('proposed');
        requestAnimationFrame(() => {
            const spot = document.getElementById(anchor);
            spot?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            spot?.focus({ preventScroll: true });
        });
    }

    if (editing)
        return (
            <Page>
                <h1 className="font-heading text-2xl font-semibold tracking-tight">
                    Edit {profile.name}
                </h1>
                {status === 'published' && (
                    <Notice tone="warning">
                        This profile is published: saved changes go live at
                        once.
                    </Notice>
                )}
                <ProfileEditor
                    profile={profile}
                    departments={data.departments}
                    saveLabel={
                        status === 'published'
                            ? 'Save and update the live profile'
                            : 'Save draft'
                    }
                    onCancel={() => setEditing(false)}
                    onSave={async (edited) => {
                        const note = await admin.save([
                            saveWrite(target, PROFILES, edited, meta, now()),
                        ]);
                        setEditing(false);
                        await reload();
                        say(note ? 'warning' : 'success', note ?? 'Saved.');
                    }}
                />
            </Page>
        );

    return (
        <Page>
            <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-heading text-2xl font-semibold tracking-tight">
                        {profile.name}
                    </h1>
                    <StatusBadge status={status} />
                    {revision && (
                        <StatusBadge status="draft" label="Changes waiting" />
                    )}
                    <RecordScoreBadge
                        score={recordScore(shown).score}
                        commendations={commendationCount(shown)}
                    />
                </div>
                <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                    {meta.createdAt && (
                        <div className="flex gap-1">
                            <dt>Added</dt>
                            <dd>{formatWhen(meta.createdAt)}</dd>
                        </div>
                    )}
                    {meta.updatedAt && (
                        <div className="flex gap-1">
                            <dt>Updated</dt>
                            <dd>{formatWhen(meta.updatedAt)}</dd>
                        </div>
                    )}
                    {meta.publishedAt && (
                        <div className="flex gap-1">
                            <dt>Published</dt>
                            <dd>{formatWhen(meta.publishedAt)}</dd>
                        </div>
                    )}
                </dl>
                {status === 'published' && (
                    <p>
                        <a
                            href={profilePath(profile)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sm underline underline-offset-4"
                        >
                            View on the site
                            <ExternalLink aria-hidden className="size-3.5" />
                            <span className="sr-only">
                                (opens in a new tab)
                            </span>
                        </a>
                    </p>
                )}
            </div>

            {message && (
                <div ref={messageRef} tabIndex={-1} className="outline-none">
                    <Notice tone={message.tone}>{message.text}</Notice>
                </div>
            )}

            {problems.length > 0 && (
                <Notice tone="error" title="Fix these before publishing">
                    <ul className="list-disc ps-5">
                        {problems.map((p) => (
                            <li key={p}>{p}</li>
                        ))}
                    </ul>
                </Notice>
            )}
            {photoMissing && (
                <Notice tone="warning" title="The headshot isn’t uploaded">
                    {profile.image} isn’t in the photo storage. Upload it in the
                    editor (Headshot) before this profile is published, or the
                    default picture shows.
                </Notice>
            )}
            {data.departmentStatus === 'draft' && (
                <Notice tone="info">
                    The department “{profile.department}” is a draft too.
                    Publish it on{' '}
                    <Link
                        href="/admin/departments"
                        className="underline underline-offset-4"
                    >
                        Departments
                    </Link>{' '}
                    to show its about and links.
                </Notice>
            )}

            <section
                aria-label="Actions"
                className="flex flex-wrap gap-2 rounded-xl bg-muted/40 p-3 ring-1 ring-foreground/10"
            >
                <Button
                    size="lg"
                    variant="outline"
                    className="min-h-10"
                    onClick={() => setEditing(true)}
                >
                    Edit
                </Button>
                {actionsFor(status).map((action) => (
                    <ConfirmButton
                        key={action}
                        label={ACTIONS[action].label}
                        title={confirmText[action].title}
                        description={confirmText[action].body}
                        confirmLabel={confirmText[action].yes}
                        variant={action === 'approve' ? 'default' : 'outline'}
                        destructive={action === 'reject'}
                        disabled={action === 'approve' && problems.length > 0}
                        onConfirm={() =>
                            run(
                                action === 'approve'
                                    ? 'Published. It shows on the site in a minute or so.'
                                    : `Done: ${ACTIONS[action].label.toLowerCase()}.`,
                                async () => {
                                    const order =
                                        action === 'approve'
                                            ? nextOrder(
                                                  (
                                                      await loadProfileSummaries(
                                                          await admin.authorized()
                                                      )
                                                  )
                                                      .filter(
                                                          (p) => p.id !== id
                                                      )
                                                      .map((p) => p.meta)
                                              )
                                            : undefined;
                                    return [
                                        transitionWrite(
                                            target,
                                            PROFILES,
                                            id,
                                            status,
                                            action,
                                            now(),
                                            order
                                        ),
                                    ];
                                }
                            )
                        }
                    />
                ))}
                <ConfirmButton
                    label="Delete"
                    title="Delete this profile for good?"
                    description={
                        <>
                            {profile.name} is removed from Firestore
                            {revision ? ', with the changes waiting on it' : ''}
                            . This can’t be undone, except from a backup.
                        </>
                    }
                    confirmLabel="Delete for good"
                    destructive
                    onConfirm={async () => {
                        try {
                            await admin.save([
                                deleteWrite(target, PROFILES, id),
                                ...(revision
                                    ? [deleteWrite(target, 'revisions', id)]
                                    : []),
                            ]);
                            router.push('/admin');
                        } catch (e) {
                            say(
                                'error',
                                e instanceof Error ? e.message : String(e)
                            );
                        }
                    }}
                />
            </section>

            {/* The admin version of the score of what the preview shows (untagged incidents, overrides). */}
            <RecordScoreBreakdown profile={shown} admin />

            {revision && (
                <section
                    aria-labelledby="changes"
                    className="flex flex-col gap-3 rounded-xl p-4 ring-1 ring-amber-600/30 dark:ring-amber-400/30"
                >
                    <h2
                        id="changes"
                        className="font-heading text-lg font-semibold"
                    >
                        Changes waiting for review
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Proposed {formatWhen(revision.createdAt)}. The public
                        profile stays as it is until you approve.
                    </p>
                    <ul className="flex list-disc flex-col gap-1 ps-5 text-sm">
                        {changes.length > 0 ? (
                            changes.map((c, i) => (
                                <li key={`${i}-${c.text}`}>
                                    {c.anchor ? (
                                        <a
                                            href={`#${c.anchor}`}
                                            className="underline underline-offset-4"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                showChange(c.anchor!);
                                            }}
                                        >
                                            {c.text}
                                        </a>
                                    ) : (
                                        c.text
                                    )}
                                </li>
                            ))
                        ) : (
                            <li>No differences from the live profile.</li>
                        )}
                    </ul>
                    <RevisionProblems profile={revision.profile} />
                    <div className="flex flex-wrap gap-2">
                        <ConfirmButton
                            label="Approve changes"
                            title="Approve these changes?"
                            description="The live profile is replaced with the proposed one."
                            confirmLabel="Approve"
                            disabled={
                                validateProfile(revision.profile).errors
                                    .length > 0
                            }
                            onConfirm={() =>
                                run(
                                    'Changes approved. They show on the site in a minute or so.',
                                    async () =>
                                        approveRevisionWrites(
                                            target,
                                            revision.profile,
                                            meta,
                                            now()
                                        )
                                )
                            }
                        />
                        <ConfirmButton
                            label="Discard changes"
                            title="Discard these changes?"
                            description="The proposal is deleted. The live profile doesn’t change."
                            confirmLabel="Discard"
                            destructive
                            onConfirm={() =>
                                run('Changes discarded.', async () => [
                                    deleteWrite(target, 'revisions', id),
                                ])
                            }
                        />
                    </div>
                </section>
            )}

            <section aria-labelledby="preview" className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2
                        id="preview"
                        className="font-heading text-lg font-semibold"
                    >
                        Preview
                    </h2>
                    {revision && (
                        <div
                            role="group"
                            aria-label="Which version"
                            className="flex gap-1 rounded-lg bg-muted p-1"
                        >
                            {(['current', 'proposed'] as const).map((v) => (
                                <Button
                                    key={v}
                                    variant={view === v ? 'outline' : 'ghost'}
                                    size="lg"
                                    className="min-h-9"
                                    aria-pressed={view === v}
                                    onClick={() => setView(v)}
                                >
                                    {v === 'current' ? 'Live' : 'With changes'}
                                </Button>
                            ))}
                        </div>
                    )}
                </div>
                {withChanges && changes.length > 0 && (
                    <p className="text-sm text-muted-foreground">
                        What’s new, changed or removed is marked with a colored
                        edge and a label. Removed items are struck through.
                    </p>
                )}
                <div className="overflow-hidden rounded-xl ring-1 ring-foreground/15 [&_article]:py-6">
                    <ProfileView
                        profile={shown}
                        changes={withChanges ? diff : undefined}
                    />
                </div>
            </section>
        </Page>
    );
}

function RevisionProblems({ profile }: { profile: ProfileRecord }) {
    const errors = validateProfile(profile).errors;
    if (errors.length === 0) return null;
    return (
        <Notice tone="error" title="The proposal doesn’t pass the checks">
            <ul className="list-disc ps-5">
                {errors.map((e) => (
                    <li key={e}>{e}</li>
                ))}
            </ul>
        </Notice>
    );
}

function Page({ children }: { children: React.ReactNode }) {
    return (
        <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-6">
            <p>
                <Link
                    href="/admin"
                    className="inline-flex min-h-10 items-center gap-1 text-sm underline underline-offset-4"
                >
                    <ArrowLeft aria-hidden className="size-4" />
                    All profiles
                </Link>
            </p>
            {children}
        </div>
    );
}
