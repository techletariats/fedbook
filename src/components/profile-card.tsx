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
                'inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground ring-1 ring-inset',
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
    children?: ReactNode;
}) {
    const chips = [
        { text: employmentLabel(profile), strong: false },
        { text: caseStatusLabel(profile), strong: true },
    ].filter((c) => c.text);
    const place = profile.state ? locationLabel(profile) : '';
    return (
        <Card
            size="sm"
            className="relative h-full flex-row items-start gap-3 px-3 transition-colors hover:bg-muted/40 hover:ring-foreground/25 has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring sm:gap-4"
        >
            <Image
                src={photoSrc(profile)}
                alt=""
                width={96}
                height={96}
                className="size-20 shrink-0 rounded-lg object-cover object-[50%_20%] ring-1 ring-foreground/10 sm:size-24"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2 self-stretch">
                <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                        <h3 className="min-w-0 font-heading text-base leading-snug font-semibold">
                            <Link
                                href={href ?? profilePath(profile)}
                                className="outline-none group-hover/card:underline group-hover/card:underline-offset-4 after:absolute after:inset-0"
                            >
                                {profile.name}
                            </Link>
                        </h3>
                        {score !== undefined &&
                            (score > 0 || showZeroScore) && (
                                <RecordScoreBadge score={score} short />
                            )}
                    </div>
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                        {roleAndPosition(profile).join(' · ')}
                    </p>
                </div>
                {chips.length > 0 && (
                    <p className="flex flex-wrap gap-1.5">
                        {chips.map((c, i) => (
                            <Fragment key={c.text}>
                                {i > 0 && <span className="sr-only">, </span>}
                                <Chip strong={c.strong}>{c.text}</Chip>
                            </Fragment>
                        ))}
                    </p>
                )}
                <div className="mt-auto flex flex-col gap-1 text-xs text-muted-foreground">
                    <p className="flex items-start gap-1.5">
                        <Building2
                            aria-hidden
                            className="mt-px size-3.5 shrink-0"
                        />
                        <span className="sr-only">Department: </span>
                        <span className="line-clamp-2">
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

/** The grid every list of profile cards uses: one column on phones, two from `sm`. */
export function ProfileGrid({ children }: { children: ReactNode }) {
    return <ul className="grid gap-3 sm:grid-cols-2">{children}</ul>;
}

/** A public list of profiles, as cards. */
export function ProfileList({ profiles }: { profiles: Profile[] }) {
    return (
        <ProfileGrid>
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
        </ProfileGrid>
    );
}
