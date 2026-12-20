import { Fragment, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Building2, MapPin } from 'lucide-react';
import { cn } from 'cn';

import { Card } from '@/components/atoms/card';
import { RecordScoreBadge } from '@/components/record-score-view';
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
import { SHOW_RECORD_SCORE_PUBLICLY, recordScore } from '@/lib/record-score';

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

/** A status on a card: how they left the job, or the case. Neutral, never verdict colors. */
function Chip({ children, strong }: { children: string; strong?: boolean }) {
    return (
        <span
            className={cn(
                'inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground ring-1 ring-inset',
                strong ? 'ring-foreground/40' : 'ring-foreground/15'
            )}
        >
            {children}
        </span>
    );
}

/**
 * One profile in a list: photo, name, the Documented harm badge, role and position, how they left
 * and the case status as chips, then the department and place. The whole card is one link,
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
     * subtitle and department, the pill row kept when empty), for ProfileGrid's equal rows.
     */
    uniform?: boolean;
    children?: ReactNode;
}) {
    const chips = [
        { text: employmentLabel(profile), strong: false },
        { text: caseStatusLabel(profile), strong: true },
    ].filter((c) => c.text);
    const showBadge = score !== undefined && (score > 0 || showZeroScore);
    const place = profile.state ? locationLabel(profile) : '';
    return (
        // Even padding on every side (16px, 20px from `sm`), the photo inside it. The photo sits in
        // a div so Card's first-child image rules (no top padding, rounded top) don't apply.
        <Card className="relative h-full flex-row items-start px-(--card-spacing) transition-colors hover:bg-muted/40 hover:ring-foreground/25 has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring sm:[--card-spacing:--spacing(5)]">
            <div className="shrink-0 self-start">
                <Image
                    src={photoSrc(profile)}
                    alt=""
                    width={88}
                    height={88}
                    className="aspect-square size-18 rounded-md object-cover object-[50%_20%] ring-1 ring-foreground/10 sm:size-22"
                />
            </div>
            {/* Top-down with even gaps; any spare height stays at the bottom. The small negative
                margin lines the name's capitals up with the photo's top edge. */}
            <div className="-mt-1 flex min-w-0 flex-1 flex-col gap-2">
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
                {/* One row of pills: the Documented harm badge first, then the neutral chips. A card
                    with neither has no row, so it's just shorter. */}
                {(showBadge || chips.length > 0 || uniform) && (
                    <p
                        className={cn(
                            'flex flex-wrap gap-1.5',
                            // Kept, empty, on wider screens so every card's lines start alike.
                            uniform && 'sm:min-h-[1.375rem]',
                            uniform &&
                                !showBadge &&
                                !chips.length &&
                                'max-sm:hidden'
                        )}
                    >
                        {showBadge && <RecordScoreBadge score={score} short />}
                        {chips.map((c, i) => (
                            <Fragment key={c.text}>
                                {(i > 0 || showBadge) && (
                                    <span className="sr-only">, </span>
                                )}
                                <Chip strong={c.strong}>{c.text}</Chip>
                            </Fragment>
                        ))}
                    </p>
                )}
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
