import Link from 'next/link';
import { Building2, ExternalLink, MapPin, Signpost } from 'lucide-react';

import { ChangeTag, Marked, Was, marked } from '@/components/change-mark';
import { LiteYouTube } from '@/components/lite-youtube';
import { MediaSection, PhotoCredit } from '@/components/media-section';
import { StandingLine } from '@/components/profile-card';
import { ProfilePhoto } from '@/components/profile-photo';
import { RecordScoreBreakdown, ScoreDot } from '@/components/record-score-view';
import {
    SideCard,
    SideCardHeader,
    SideCardLabel,
    SideCardNote,
    SideCardStatus,
    SideCardValue,
} from '@/components/side-card';
import { tagHref, tagLabel } from '@/lib/filters';
import { departmentPath } from '@/lib/department-data';
import {
    fieldAnchor,
    type Field,
    type ItemChange,
    type ProfileDiff,
} from '@/lib/profile-diff';
import {
    EVENT_TYPES,
    ROLE_CHOICE,
    ROLES,
    avatarPhoto,
    STATES,
    CASE_STATUSES,
    SEPARATIONS,
    employmentLabel,
    formatDate,
    formatMoney,
    listPath,
    locationLabel,
    photoSrc,
    siteName,
    youTubeId,
    type Profile,
    type TimelineEvent,
} from '@/lib/profiles';
import {
    SHOW_RECORD_SCORE_PUBLICLY,
    hasCommendation,
    honorsUnit,
    recordScore,
    scoreTone,
    scoreWord,
} from '@/lib/record-score';

const external = (
    <>
        <ExternalLink aria-hidden className="inline size-3.5 align-baseline" />
        <span className="sr-only"> (opens in a new tab)</span>
    </>
);

function SourceLink({ href, children }: { href: string; children: string }) {
    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4"
        >
            {children}
            {external}
        </a>
    );
}

/**
 * The side card for a commended officer with no documented harm (Jade, 2026-12-20): their
 * commendations, newest first, instead of a "Documented harm" card at 0. Shown exactly when the
 * harm bar is green (`scoreTone()`), so the rule lives in one place. Built like the harm card
 * (SideCard): title, a status row with the green dot, a line on what counts, the list, a note.
 * In the admin review each commendation is marked like the timeline's items; the anchor stays on
 * the timeline.
 */
function CommendationsCard({
    commendations,
}: {
    commendations: ItemChange<TimelineEvent>[];
}) {
    // A removed one is still listed in the admin review, struck through, but not counted.
    const count = commendations.filter((c) => c.kind !== 'removed').length;
    return (
        <SideCard labelledBy="commendations">
            <SideCardHeader
                id="commendations"
                title="Commendations"
                status={
                    <SideCardStatus
                        dot={
                            <ScoreDot
                                score={0}
                                commended
                                className="size-3.5"
                            />
                        }
                        word={scoreWord(0, true)}
                        value={count}
                        unit={honorsUnit(count)}
                    />
                }
            />
            <p className="text-sm">
                Sourced recognition for exceptional work, community service or
                another honorable mention. Commendations add nothing to the
                score.
            </p>
            <ol className="flex flex-col divide-y">
                {commendations.map(({ item: e, kind }) => (
                    <li
                        key={`${kind ?? ''}${e.date}-${e.url}`}
                        data-change={kind}
                        className={marked(
                            'flex flex-col gap-0.5 py-2 text-sm',
                            kind
                        )}
                    >
                        {kind && <ChangeTag kind={kind} />}
                        <p className="text-muted-foreground">
                            <time dateTime={e.date}>{formatDate(e.date)}</time>
                        </p>
                        <p className={kind && 'change-text'}>{e.description}</p>
                        <p className="text-muted-foreground">
                            Source:{' '}
                            <SourceLink href={e.url}>
                                {siteName(e.url)}
                            </SourceLink>
                        </p>
                    </li>
                ))}
            </ol>
            <SideCardNote>
                No documented harm in the record. Everything sourced is in the{' '}
                <a href="#timeline" className="underline underline-offset-4">
                    timeline
                </a>
                .
            </SideCardNote>
        </SideCard>
    );
}

/** Every item of a list, unchanged, when there's no diff to show. */
const plain = <T,>(items: T[]): ItemChange<T>[] =>
    items.map((item) => ({ item, fields: [] }));

const EVENT_FIELDS: Record<string, string> = {
    date: 'date',
    type: 'type',
    description: 'description',
    url: 'source',
    amount: 'amount',
};

/**
 * The whole profile page: who, where, where they stand now, what happened, and every source.
 * `changes` is for the admin review page only: it highlights what a revision adds, changes and
 * removes. The public pages never pass it, and without it nothing here is marked.
 */
export function ProfileView({
    profile,
    changes,
    showScore = SHOW_RECORD_SCORE_PUBLICLY,
}: {
    profile: Profile;
    changes?: ProfileDiff;
    /**
     * The Documented harm badge under the name, linking to its breakdown with sources. Follows
     * SHOW_RECORD_SCORE_PUBLICLY. The admin review's preview shows what the public sees.
     */
    showScore?: boolean;
}) {
    const role = ROLES[profile.role];
    const place = locationLabel(profile);
    const licensed = avatarPhoto(profile);
    const field = (f: Field) => {
        const c = changes?.fields[f];
        return {
            kind: c?.kind === 'removed' ? undefined : c?.kind,
            anchor: fieldAnchor(f),
            was:
                c?.kind === 'changed' && c.before ? (
                    <Was>{c.before}</Was>
                ) : undefined,
        };
    };
    // The district shows with its source, so a new source marks it too.
    const district = {
        ...field('district'),
        kind:
            field('district').kind ??
            (changes?.fields.districtUrl ? ('changed' as const) : undefined),
    };
    const removed = (f: Field) =>
        changes?.fields[f]?.kind === 'removed' ? changes.fields[f] : undefined;
    const events = changes?.events ?? plain(profile.events);
    const sources = changes?.sources ?? plain(profile.sources);
    const keywords = changes?.keywords ?? plain(profile.keywords);
    const details = changes?.details ?? plain(profile.details);
    // Commended with no documented harm: the same condition that turns the harm bar green.
    const commendedCard =
        scoreTone(recordScore(profile).score, hasCommendation(profile)) ===
        'green';
    const commendations = events
        .filter(({ item }) => item.type === 'commendation')
        .sort((a, b) => b.item.date.localeCompare(a.item.date));
    const employment = profile.employment ?? { employed: 'unknown' };
    // "Unknown" isn't shown: there's nothing sourced to say.
    const hasEmployment = employment.employed !== 'unknown';

    return (
        <article className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-12">
            <nav aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                    <li>
                        <Link
                            href={listPath(profile.role)}
                            className="underline underline-offset-4"
                        >
                            {ROLE_CHOICE ? role.label : 'All'}
                        </Link>
                    </li>
                    {profile.state && (
                        <li className="before:me-1 before:content-['/']">
                            <Link
                                href={listPath(profile.role, profile.state)}
                                className="underline underline-offset-4"
                            >
                                {STATES[profile.state]}
                            </Link>
                        </li>
                    )}
                    <li
                        aria-current="page"
                        className="before:me-1 before:content-['/']"
                    >
                        {profile.name}
                    </li>
                </ol>
            </nav>

            {/* Desktop: name and record on the left, status and score beside them from the top. Phones keep this order. */}
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:items-start">
                <header className="flex flex-col gap-5 sm:flex-row sm:items-center lg:col-start-1 lg:row-start-1">
                    <Marked {...field('image')} was={undefined}>
                        <ProfilePhoto
                            src={photoSrc(profile)}

                            name={profile.name}

                            // The default picture is a placeholder, not a photo of them.

                            alt={
                                licensed
                                    ? licensed.alt
                                    : profile.image
                                      ? `Photo of ${profile.name}`
                                      : ''
                            }

                            zoomable={Boolean(licensed || profile.image)}

                            focusTop={Boolean(licensed)}

                            caption={
                                licensed && <PhotoCredit item={licensed} />
                            }
                        />
                    </Marked>
                    <div className="flex min-w-0 flex-col gap-2">
                        <Marked {...field('name')}>
                            <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                                {profile.name}
                            </h1>
                        </Marked>
                        <Marked {...field('position')}>
                            <StandingLine
                                profile={profile}
                                className="text-lg text-muted-foreground"
                            />
                        </Marked>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                            <Marked {...field('department')}>
                                <p className="flex items-center gap-1.5">
                                    <Building2
                                        aria-hidden
                                        className="size-4 shrink-0"
                                    />
                                    <span className="sr-only">
                                        Department:{' '}
                                    </span>
                                    {/* The department's own website is on its page. */}
                                    <Link
                                        href={departmentPath(
                                            profile.department
                                        )}
                                        className="underline underline-offset-4"
                                    >
                                        {profile.department}
                                    </Link>
                                </p>
                            </Marked>
                            {removed('district') && (
                                <Marked
                                    kind="removed"
                                    anchor={fieldAnchor('district')}
                                >
                                    <p>
                                        District: {removed('district')?.before}
                                    </p>
                                </Marked>
                            )}
                            <Marked {...district}>
                                {profile.district && (
                                    <p className="flex flex-wrap items-center gap-x-1.5">
                                        <Signpost
                                            aria-hidden
                                            className="size-4 shrink-0"
                                        />
                                        <span className="sr-only">
                                            District:{' '}
                                        </span>
                                        {profile.district}
                                        <span className="text-sm text-muted-foreground">
                                            (source:{' '}
                                            <SourceLink
                                                href={profile.districtUrl}
                                            >
                                                {siteName(profile.districtUrl)}
                                            </SourceLink>
                                            )
                                        </span>
                                    </p>
                                )}
                            </Marked>
                            {removed('location') && (
                                <Marked
                                    kind="removed"
                                    anchor={fieldAnchor('location')}
                                >
                                    <p>
                                        Location: {removed('location')?.before}
                                    </p>
                                </Marked>
                            )}
                            <Marked {...field('location')}>
                                {place && (
                                    <p className="flex items-center gap-1.5">
                                        <MapPin
                                            aria-hidden
                                            className="size-4 shrink-0"
                                        />
                                        <span className="sr-only">
                                            Location:{' '}
                                        </span>
                                        {place}
                                    </p>
                                )}
                            </Marked>
                        </div>
                        {details.length > 0 && (
                            <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                                {details.map(
                                    ({ item: d, kind, anchor, before }) => (
                                        <div
                                            key={`${kind ?? ''}${d.label}`}
                                            id={anchor}
                                            data-change={kind}
                                            className={
                                                kind
                                                    ? marked(
                                                          'flex flex-wrap items-center gap-1',
                                                          kind
                                                      )
                                                    : 'flex gap-1'
                                            }
                                        >
                                            {kind && <ChangeTag kind={kind} />}
                                            <dt className="text-muted-foreground">
                                                {d.label}:
                                            </dt>
                                            <dd
                                                className={
                                                    kind && 'change-text'
                                                }
                                            >
                                                {d.value}
                                            </dd>
                                            {before && (
                                                <dd className="text-muted-foreground">
                                                    (was <s>{before.value}</s>)
                                                </dd>
                                            )}
                                        </div>
                                    )
                                )}
                            </dl>
                        )}
                        {licensed && (
                            <p className="text-xs text-muted-foreground">
                                <PhotoCredit item={licensed} />
                            </p>
                        )}
                    </div>
                </header>

                <aside className="flex min-w-0 flex-col gap-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
                    {/* The score (or Commendations) card first, then employment and case status
                        under it (Jade, 2026-12-21). */}
                    {showScore &&
                        (commendedCard ? (
                            <CommendationsCard commendations={commendations} />
                        ) : (
                            <RecordScoreBreakdown profile={profile} />
                        ))}

                    {(['employment', 'caseStatus'] as const).map(
                        (f) =>
                            removed(f) && (
                                <Marked
                                    key={f}
                                    kind="removed"
                                    anchor={fieldAnchor(f)}
                                >
                                    <p>
                                        {f === 'employment'
                                            ? 'Employment'
                                            : 'Case status'}
                                        : {removed(f)?.before}
                                    </p>
                                </Marked>
                            )
                    )}
                    {(hasEmployment || profile.caseStatus) && (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                            <Marked {...field('employment')}>
                                {hasEmployment && (
                                    <SideCard labelledBy="employment" compact>
                                        <SideCardLabel id="employment">
                                            Employment
                                            {employment.date &&
                                                ` as of ${formatDate(employment.date)}`}
                                        </SideCardLabel>
                                        <SideCardValue>
                                            {employment.employed === 'yes'
                                                ? 'Employed'
                                                : employment.separation &&
                                                    employment.separation !==
                                                        'other'
                                                  ? SEPARATIONS[
                                                        employment.separation
                                                    ]
                                                  : employmentLabel(profile)}
                                        </SideCardValue>
                                        {employment.url && (
                                            <SideCardNote>
                                                Source:{' '}
                                                <SourceLink
                                                    href={employment.url}
                                                >
                                                    {siteName(employment.url)}
                                                </SourceLink>
                                            </SideCardNote>
                                        )}
                                    </SideCard>
                                )}
                            </Marked>
                            <Marked {...field('caseStatus')}>
                                {profile.caseStatus && (
                                    <SideCard labelledBy="case-status" compact>
                                        <SideCardLabel id="case-status">
                                            Case status as of{' '}
                                            {formatDate(
                                                profile.caseStatus.date
                                            )}
                                        </SideCardLabel>
                                        <SideCardValue>
                                            {
                                                CASE_STATUSES[
                                                    profile.caseStatus.value
                                                ]
                                            }
                                        </SideCardValue>
                                        <SideCardNote>
                                            Source:{' '}
                                            <SourceLink
                                                href={profile.caseStatus.url}
                                            >
                                                {siteName(
                                                    profile.caseStatus.url
                                                )}
                                            </SourceLink>
                                        </SideCardNote>
                                    </SideCard>
                                )}
                            </Marked>
                        </div>
                    )}

                    {keywords.length > 0 && (
                        <section aria-labelledby="related">
                            <h2 id="related" className="sr-only">
                                Related to
                            </h2>
                            <ul className="flex flex-wrap gap-2">
                                {keywords.map(({ item: k, kind, anchor }) => (
                                    <li
                                        key={`${kind ?? ''}${k}`}
                                        id={anchor}
                                        data-change={kind}
                                        className={
                                            kind
                                                ? marked(
                                                      'flex items-center gap-2 text-sm',
                                                      kind
                                                  )
                                                : undefined
                                        }
                                    >
                                        {kind && <ChangeTag kind={kind} />}
                                        {kind ? (
                                            <span className="change-text">
                                                {tagLabel(k)}
                                            </span>
                                        ) : (
                                            // Each pill finds every profile with that tag (Jade, 2026-12-21).
                                            <Link
                                                href={tagHref(k)}
                                                aria-label={`Find profiles tagged ${tagLabel(k)}`}
                                                className="block rounded-full border border-control px-3 py-1 text-sm transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                                            >
                                                {tagLabel(k)}
                                            </Link>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </aside>
                <div className="flex min-w-0 flex-col gap-8 lg:col-start-1 lg:row-start-2">
                    {removed('summary') && (
                        <Marked kind="removed" anchor={fieldAnchor('summary')}>
                            <p>Summary: {removed('summary')?.before}</p>
                        </Marked>
                    )}
                    <Marked
                        {...field('summary')}
                        was={
                            changes?.fields.summary?.kind === 'changed' &&
                            changes.fields.summary.parts.includes('text') ? (
                                <details className="text-sm text-muted-foreground">
                                    <summary className="cursor-pointer underline underline-offset-4">
                                        Show the old summary
                                    </summary>
                                    <p className="mt-1 leading-relaxed">
                                        {changes.fields.summary.before}
                                    </p>
                                </details>
                            ) : undefined
                        }
                    >
                        {profile.summary && (
                            <section
                                aria-labelledby="summary"
                                className="flex flex-col gap-2"
                            >
                                <h2
                                    id="summary"
                                    className="font-heading text-xl font-semibold"
                                >
                                    Summary
                                </h2>
                                <p className="leading-relaxed">
                                    {profile.summary.text}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Source:{' '}
                                    <SourceLink href={profile.summary.url}>
                                        {profile.summary.source}
                                    </SourceLink>
                                </p>
                            </section>
                        )}
                    </Marked>

                    {events.length > 0 && (
                        <section
                            aria-labelledby="timeline"
                            className="flex flex-col gap-4"
                        >
                            <h2
                                id="timeline"
                                className="font-heading text-xl font-semibold"
                            >
                                Timeline
                            </h2>
                            <ol className="flex flex-col gap-4 border-s ps-4">
                                {events.map(
                                    ({
                                        item: e,
                                        kind,
                                        anchor,
                                        before,
                                        fields,
                                    }) => (
                                        <li
                                            key={`${kind ?? ''}${e.date}-${e.type}-${e.url}`}
                                            id={anchor}
                                            tabIndex={kind && -1}
                                            data-change={kind}
                                            className={marked(
                                                'flex flex-col gap-1',
                                                kind
                                            )}
                                        >
                                            {kind && <ChangeTag kind={kind} />}
                                            <p
                                                className={
                                                    kind
                                                        ? 'change-text text-sm text-muted-foreground'
                                                        : 'text-sm text-muted-foreground'
                                                }
                                            >
                                                <time dateTime={e.date}>
                                                    {formatDate(e.date)}
                                                </time>{' '}
                                                ·{' '}
                                                <span className="font-medium text-foreground">
                                                    {EVENT_TYPES[e.type]}
                                                </span>
                                                {e.amount !== undefined &&
                                                    ` · ${formatMoney(e.amount)}`}
                                            </p>
                                            <p
                                                className={
                                                    kind && 'change-text'
                                                }
                                            >
                                                {e.description}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                Source:{' '}
                                                <SourceLink href={e.url}>
                                                    {siteName(e.url)}
                                                </SourceLink>
                                            </p>
                                            {before &&
                                                fields
                                                    .filter(
                                                        (f) => f in EVENT_FIELDS
                                                    )
                                                    .map((f) => (
                                                        <Was
                                                            key={f}
                                                            label={
                                                                EVENT_FIELDS[f]
                                                            }
                                                        >
                                                            {f === 'date'
                                                                ? formatDate(
                                                                      before.date
                                                                  )
                                                                : f === 'type'
                                                                  ? EVENT_TYPES[
                                                                        before
                                                                            .type
                                                                    ]
                                                                  : f ===
                                                                      'amount'
                                                                    ? before.amount ===
                                                                      undefined
                                                                        ? 'none'
                                                                        : formatMoney(
                                                                              before.amount
                                                                          )
                                                                    : f ===
                                                                        'url'
                                                                      ? before.url
                                                                      : before.description}
                                                        </Was>
                                                    ))}
                                        </li>
                                    )
                                )}
                            </ol>
                        </section>
                    )}

                    <MediaSection profile={profile} changes={changes?.media} />

                    {sources.length > 0 && (
                        <section
                            aria-labelledby="sources"
                            className="flex flex-col gap-4"
                        >
                            <h2
                                id="sources"
                                className="font-heading text-xl font-semibold"
                            >
                                News and video
                            </h2>
                            <ul className="flex flex-col gap-4">
                                {sources.map(
                                    ({
                                        item: r,
                                        kind,
                                        anchor,
                                        before,
                                        fields,
                                    }) => {
                                        const videoId = youTubeId(r.url);
                                        return (
                                            <li
                                                key={`${kind ?? ''}${r.url}`}
                                                id={anchor}
                                                tabIndex={kind && -1}
                                                data-change={kind}
                                                className={marked(
                                                    'flex flex-col overflow-hidden rounded-xl ring-1 ring-foreground/10',
                                                    kind
                                                )}
                                            >
                                                {kind && (
                                                    <ChangeTag kind={kind} />
                                                )}
                                                {videoId && (
                                                    <LiteYouTube
                                                        videoId={videoId}
                                                        title={r.title}
                                                        url={r.url}
                                                    />
                                                )}
                                                <div
                                                    className={
                                                        kind
                                                            ? 'change-text flex flex-col gap-1 p-4'
                                                            : 'flex flex-col gap-1 p-4'
                                                    }
                                                >
                                                    <p className="text-sm text-muted-foreground">
                                                        {siteName(r.url)} ·{' '}
                                                        {formatDate(r.date)}
                                                    </p>
                                                    <a
                                                        href={r.url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="font-medium underline underline-offset-4"
                                                    >
                                                        {r.title}
                                                        {external}
                                                    </a>
                                                    {before &&
                                                        fields.map((f) => (
                                                            <Was
                                                                key={f}
                                                                label={
                                                                    f === 'url'
                                                                        ? 'link'
                                                                        : f
                                                                }
                                                            >
                                                                {f === 'date'
                                                                    ? formatDate(
                                                                          before.date
                                                                      )
                                                                    : f ===
                                                                        'url'
                                                                      ? before.url
                                                                      : before.title}
                                                            </Was>
                                                        ))}
                                                </div>
                                            </li>
                                        );
                                    }
                                )}
                            </ul>
                        </section>
                    )}
                </div>
            </div>
        </article>
    );
}
