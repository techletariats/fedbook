import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Building2, Gavel, MapPin } from 'lucide-react';
import { cn } from 'cn';

import { Card } from '@/components/atoms/card';
import { recordLineParts, roleAndPosition } from '@/lib/profile-data';
import {
    locationLabel,
    photoSrc,
    profilePath,
    standingParts,
    type Profile,
} from '@/lib/profiles';
import {
    SHOW_RECORD_SCORE_PUBLICLY,
    commendationCount,
    recordScore,
    scoreBarText,
    scoreColor,
} from '@/lib/record-score';

/** "Police · Sergeant · Fired · Convicted", with commas for screen readers. */
export function StandingLine({
    profile,
    className = 'text-muted-foreground',
}: {
    profile: Pick<Profile, 'role' | 'position' | 'employment' | 'caseStatus'>;
    className?: string;
}) {
    const parts = standingParts(profile);
    return (
        <p className={className}>
            {parts.map((part, i) => (
                <span key={part}>
                    {i > 0 && (
                        <>
                            <span aria-hidden> · </span>
                            <span className="sr-only">, </span>
                        </>
                    )}
                    {part}
                </span>
            ))}
        </p>
    );
}

/** What a card shows: enough of a profile for the admin list, which doesn't load all of it. */
export type CardProfile = Pick<
    Profile,
    | 'id'
    | 'role'
    | 'name'
    | 'position'
    | 'employment'
    | 'caseStatus'
    | 'events'
    | 'department'
    | 'district'
    | 'state'
    | 'city'
    | 'image'
    | 'media'
>;

/**
 * The Documented harm score as a bar along the bottom of a card: "Harm level · 30 Moderate", on
 * one solid tint of the score's color across the full width (not a progress bar, Jade), with a
 * top border in the color. The text stays the theme's foreground, so contrast holds in light and dark, and the
 * band word means color is never the only signal. Every card has it: at 0 it reads "Harm level ·
 * 0 Neutral" in the scale's grey, or "Commended · 2 Honors" in green when the record has
 * commendations (`commendations`, the count; Jade 2026-12-20, wording 2026-12-21). A commendation
 * never changes a score above 0. The wording is `scoreBarText()`'s.
 */
export function ScoreBar({
    score,
    commendations = 0,
}: {
    score: number;
    commendations?: number;
}) {
    const commended = commendations > 0;
    const { label, value, aria } = scoreBarText(score, commendations);
    return (
        <div
            role="img"
            aria-label={aria}
            title={aria}
            className="flex h-9 shrink-0 items-center gap-1.5 border-t px-4 text-xs text-foreground sm:px-5"
            style={{
                backgroundColor: scoreColor(score, 0.32, commended),
                borderTopColor: scoreColor(score, 0.7, commended),
            }}
        >
            <span>{label}</span>
            <span aria-hidden>·</span>
            <span className="font-semibold tabular-nums">{value}</span>
        </div>
    );
}

/**
 * One profile in a list: a photo panel on the left, then name, role and position, then
 * department, place and the record (`recordLineParts`: the case, an open investigation, a lawsuit
 * or settlement, then how they left; NO_RECORD_LABEL only when a source says there's no case) on icon lines, and the
 * Documented harm bar along the bottom. The whole card is one link,
 * stretched from the name, so its accessible name is the person's name; nothing else on it is a
 * link (the department is linked on the profile). The photo is decorative here (the name follows
 * it); its credit is on the profile.
 *
 * The admin list reuses it with `href` (its own page for the profile) and `children` (status
 * badges and dates, at the bottom). The public lists pass neither, only `score`.
 */
export function ProfileCard({
    profile,
    href,
    score,
    children,
}: {
    profile: CardProfile;
    href?: string;
    /**
     * The Documented harm bar along the card's bottom, at 0 too ("0 Neutral"), so every card in a
     * list has the same footer. Public lists pass it while SHOW_RECORD_SCORE_PUBLICLY is on.
     */
    score?: number;
    children?: ReactNode;
}) {
    // Case status, investigation, lawsuit, then how they left: "Convicted · Lawsuit · Fired".
    // Always one line, so every card in a row keeps the same height.
    const status = recordLineParts(profile);
    // NO_RECORD_LABEL only when a source says there's no case, with the same neutral gavel (not a
    // "cleared" mark). With no data the line is empty but keeps its height.
    const place = profile.state ? locationLabel(profile) : '';
    return (
        // The photo is a full-height panel on the left, clipped by the card's own rounded corners,
        // with a width set by the card's own width (104, 128 or 160px), so every card in a list
        // matches and narrow cards keep room for the text. The text has the padding. The score
        // bar runs under both, along the card's bottom.
        <Card className="@container/card relative h-full flex-col gap-0 p-0 transition-colors hover:bg-muted/40 hover:ring-foreground/25 has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring">
            <div className="flex min-h-0 flex-1 flex-row items-stretch">
                <div className="relative min-h-32 w-26 shrink-0 bg-muted @sm/card:w-32 @md/card:w-40">
                    <Image
                        src={photoSrc(profile)}
                        alt=""
                        fill
                        sizes="(min-width: 640px) 160px, 104px"
                        className="object-cover object-[50%_20%]"
                    />
                </div>
                {/* Top-down with even gaps; any spare height stays at the bottom. */}
                <div className="flex min-w-0 flex-1 flex-col gap-2 px-4 py-4 sm:px-5">
                    <div className="flex flex-col gap-0.5">
                        <h3 className="font-heading text-base leading-snug font-semibold">
                            <Link
                                href={href ?? profilePath(profile)}
                                className="outline-none group-hover/card:underline group-hover/card:underline-offset-4 after:absolute after:inset-0"
                            >
                                {profile.name}
                            </Link>
                        </h3>
                        <p className="line-clamp-2 text-sm text-muted-foreground sm:line-clamp-1">
                            {roleAndPosition(profile).join(' · ')}
                        </p>
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                        <p className="flex items-start gap-1.5">
                            <Building2
                                aria-hidden
                                className="mt-px size-3.5 shrink-0"
                            />
                            <span className="sr-only">Department: </span>
                            <span
                                className="line-clamp-2 sm:line-clamp-1"
                                title={[profile.department, profile.district]
                                    .filter(Boolean)
                                    .join(' · ')}
                            >
                                {profile.department}
                                {profile.district && (
                                    <>
                                        <span aria-hidden> · </span>
                                        <span className="sr-only">, </span>
                                        {profile.district}
                                    </>
                                )}
                            </span>
                        </p>
                        {place && (
                            <p className="flex items-start gap-1.5">
                                <MapPin
                                    aria-hidden
                                    className="mt-px size-3.5 shrink-0"
                                />
                                <span className="sr-only">Location: </span>
                                {place}
                            </p>
                        )}
                        {status.length === 0 && (
                            // Nothing known: no line, but its height stays so rows match.
                            <p aria-hidden className="invisible">
                                &nbsp;
                            </p>
                        )}
                        {status.length > 0 && (
                            <p className="flex min-w-0 items-start gap-1.5">
                                <Gavel
                                    aria-hidden
                                    className="mt-px size-3.5 shrink-0"
                                />
                                <span className="sr-only">Record: </span>
                                <span
                                    className="line-clamp-1 min-w-0"
                                    title={status.join(' · ')}
                                >
                                    {status.map((part, i) => (
                                        <span key={part}>
                                            {i > 0 && (
                                                <>
                                                    <span aria-hidden> · </span>
                                                    <span className="sr-only">
                                                        ,{' '}
                                                    </span>
                                                </>
                                            )}
                                            {part}
                                        </span>
                                    ))}
                                </span>
                            </p>
                        )}
                    </div>
                    {children}
                </div>
            </div>
            {score !== undefined && (
                <ScoreBar
                    score={score}
                    commendations={commendationCount(profile)}
                />
            )}
        </Card>
    );
}

/**
 * The grid every list of profile cards uses: one column on phones, two from `sm`. `equalRows`
 * (the public lists) makes every row as tall as the tallest from `sm`, so all cards match.
 */
export function ProfileGrid({
    children,
    equalRows = false,
    wide = false,
    side = false,
}: {
    children: ReactNode;
    equalRows?: boolean;
    /** Three columns on desktop, for a list that spans the full page width. */
    wide?: boolean;
    /** One column on desktop, for a list in a page's right-hand column. */
    side?: boolean;
}) {
    return (
        <ul
            className={cn(
                'grid gap-3 sm:grid-cols-2',
                equalRows && 'sm:auto-rows-fr',
                wide && 'lg:grid-cols-3',
                side && 'lg:grid-cols-1'
            )}
        >
            {children}
        </ul>
    );
}

/** A card-sized link that ends a short list, so an odd count doesn't leave a gap in the grid. */
export function BrowseAllCard({
    href,
    label,
}: {
    href: string;
    label: string;
}) {
    return (
        <Card className="relative h-full min-h-32 items-center justify-center gap-0 p-6 transition-colors hover:bg-muted/40 hover:ring-foreground/25 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring">
            <Link
                href={href}
                className="flex items-center gap-2 font-heading text-lg font-semibold outline-none after:absolute after:inset-0"
            >
                {label}
                <ArrowRight aria-hidden className="size-5 shrink-0" />
            </Link>
        </Card>
    );
}

/** A public list of profiles, as cards. `after` adds one more grid cell at the end. */
export function ProfileList({
    profiles,
    after,
    wide = false,
    side = false,
}: {
    profiles: Profile[];
    after?: ReactNode;
    wide?: boolean;
    side?: boolean;
}) {
    return (
        <ProfileGrid equalRows wide={wide} side={side}>
            {profiles.map((p) => (
                <li key={p.id}>
                    <ProfileCard
                        profile={p}
                        score={
                            SHOW_RECORD_SCORE_PUBLICLY
                                ? recordScore(p).score
                                : undefined
                        }
                    />
                </li>
            ))}
            {after && <li>{after}</li>}
        </ProfileGrid>
    );
}
