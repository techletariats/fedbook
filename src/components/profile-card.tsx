import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Building2, Gavel, MapPin } from 'lucide-react';
import { cn } from 'cn';

import { Card } from '@/components/atoms/card';
import {
    caseStatusLabel,
    employmentLabel,
    roleAndPosition,
} from '@/lib/profile-data';
import {
    locationLabel,
    photoSrc,
    profilePath,
    standingParts,
    type Profile,
} from '@/lib/profiles';
import {
    MAX_SCORE,
    SCORE_LABEL,
    SHOW_RECORD_SCORE_PUBLICLY,
    recordScore,
    scoreBand,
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
    | 'department'
    | 'district'
    | 'state'
    | 'city'
    | 'image'
    | 'media'
>;

/**
 * The Documented harm score as a small square in the card's corner: the number large, the band
 * word under it, tinted on the grey → yellow → red scale with the text in the theme's foreground
 * (like RecordScoreBadge, so contrast holds and color is never the only signal).
 */
export function ScoreBlock({ score }: { score: number }) {
    const band = scoreBand(score);
    return (
        <div
            role="img"
            aria-label={`${SCORE_LABEL}: ${band}, ${score} out of ${MAX_SCORE}`}
            title={`${SCORE_LABEL}: ${band}, ${score} out of ${MAX_SCORE}`}
            className="flex h-14 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border px-1 text-foreground"
            style={{
                backgroundColor: scoreColor(score, 0.15),
                borderColor: scoreColor(score),
            }}
        >
            <span className="font-heading text-xl leading-none font-semibold tabular-nums">
                {score}
            </span>
            <span className="text-[0.6875rem] leading-none font-medium">
                {band}
            </span>
        </div>
    );
}

/**
 * One profile in a list: a photo panel on the left, then name, role and position beside the
 * Documented harm score, then department, place and status (the case, then how they left),
 * each on an icon line. The whole card is one link,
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
    showZeroScore = false,
    uniform = false,
    children,
}: {
    profile: CardProfile;
    href?: string;
    /**
     * The Documented harm badge, on public cards while SHOW_RECORD_SCORE_PUBLICLY is on. Left
     * out at 0: a card shows it only when a documented incident adds points; the profile page
     * shows "None" in grey.
     */
    score?: number;
    /** The admin cards show the badge at 0 too ("None"). */
    showZeroScore?: boolean;
    /**
     * Public lists: from `sm` the same lines in the same places on every card (one-line
     * subtitle and department, the score's height kept when there's none), for ProfileGrid's
     * equal rows.
     */
    uniform?: boolean;
    children?: ReactNode;
}) {
    // Case status first, then how they left: "Convicted · Fired".
    const status = [caseStatusLabel(profile), employmentLabel(profile)].filter(
        Boolean
    );
    const showScore = score !== undefined && (score > 0 || showZeroScore);
    const place = profile.state ? locationLabel(profile) : '';
    return (
        // The photo is a full-height panel on the left, clipped by the card's own rounded corners,
        // with a width set by the card's own width (104, 128 or 160px), so every card in a list
        // matches and narrow cards keep room for the text. The text has the padding.
        <Card className="@container/card relative h-full flex-row items-stretch gap-0 p-0 transition-colors hover:bg-muted/40 hover:ring-foreground/25 has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring">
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
                {/* Name and subtitle beside the score, which never runs under them. Without a
                    score the name gets the full width. */}
                <div
                    className={cn(
                        'flex items-start gap-3',
                        uniform && 'sm:min-h-14'
                    )}
                >
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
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
                    {showScore && <ScoreBlock score={score} />}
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
                    {status.length > 0 && (
                        <p className="flex items-start gap-1.5">
                            <Gavel
                                aria-hidden
                                className="mt-px size-3.5 shrink-0"
                            />
                            <span className="sr-only">Status: </span>
                            <span className="line-clamp-1">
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
}: {
    children: ReactNode;
    equalRows?: boolean;
}) {
    return (
        <ul
            className={cn(
                'grid gap-3 sm:grid-cols-2',
                equalRows && 'sm:auto-rows-fr'
            )}
        >
            {children}
        </ul>
    );
}

/** A public list of profiles, as cards. */
export function ProfileList({ profiles }: { profiles: Profile[] }) {
    return (
        <ProfileGrid equalRows>
            {profiles.map((p) => (
                <li key={p.id}>
                    <ProfileCard
                        profile={p}
                        uniform
                        score={
                            SHOW_RECORD_SCORE_PUBLICLY
                                ? recordScore(p).score
                                : undefined
                        }
                    />
                </li>
            ))}
        </ProfileGrid>
    );
}
