import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';

import { Card } from '@/components/atoms/card';
import { RecordScoreBadge } from '@/components/record-score-view';
import { departmentPath } from '@/lib/department-data';
import {
    avatarPhoto,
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

/**
 * One profile in a list: photo, name, role and position (with how they left and the case status),
 * department, district and place. The whole card is
 * the link, stretched from the name. The department is its own link, beside the name's in the
 * markup (never inside it) and above the stretched area, so both work by mouse, touch and
 * keyboard. `linkDepartment={false}` leaves it as text, for the department's own page. The photo
 * is decorative here (the name follows it); its credit is on the profile.
 *
 * The admin list reuses it with `href` (its own page for the profile) and `children` (status
 * badges and dates, under the place). The public lists pass neither, only `score`.
 */
export function ProfileCard({
    profile,
    linkDepartment = true,
    href,
    score,
    children,
}: {
    profile: CardProfile;
    linkDepartment?: boolean;
    href?: string;
    /**
     * The Documented harm badge, on public cards while SHOW_RECORD_SCORE_PUBLICLY is on. Left
     * out at 0: a card shows it only when a documented incident adds points; the profile page
     * shows "None" in grey.
     */
    score?: number;
    children?: ReactNode;
}) {
    // Licensed photos are rarely cropped to the face, so they're positioned toward the top.
    const licensed = !!avatarPhoto(profile);
    return (
        <Card
            size="sm"
            className="relative flex-row items-center gap-3 px-3 hover:bg-muted/50 has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring"
        >
            <Image
                src={photoSrc(profile)}
                alt=""
                width={64}
                height={64}
                className={`size-16 shrink-0 rounded-lg object-cover ${licensed ? 'object-[50%_20%]' : ''}`}
            />
            <div className="min-w-0">
                <h3 className="font-heading text-base font-medium">
                    <Link
                        href={href ?? profilePath(profile)}
                        className="outline-none after:absolute after:inset-0"
                    >
                        {profile.name}
                    </Link>
                </h3>
                <StandingLine profile={profile} />
                <p className="text-muted-foreground">
                    {linkDepartment ? (
                        <Link
                            href={departmentPath(profile.department)}
                            // The padding makes it at least 24px tall (WCAG 2.2 AA target size) without
                            // moving the lines around it.
                            className="relative z-10 rounded-sm box-decoration-clone py-1 underline underline-offset-4 outline-ring hover:text-foreground focus-visible:outline-3"
                        >
                            {profile.department}
                        </Link>
                    ) : (
                        profile.department
                    )}
                    {profile.district && (
                        <>
                            <span aria-hidden> · </span>
                            <span className="sr-only">, </span>
                            {profile.district}
                        </>
                    )}
                </p>
                {profile.state && (
                    <p className="text-muted-foreground">
                        {locationLabel(profile)}
                    </p>
                )}
                {score !== undefined && score > 0 && (
                    <p className="mt-1.5">
                        <RecordScoreBadge score={score} short />
                    </p>
                )}
                {children}
            </div>
        </Card>
    );
}

export function ProfileList({
    profiles,
    linkDepartment,
}: {
    profiles: Profile[];
    linkDepartment?: boolean;
}) {
    return (
        <ul className="grid gap-3 sm:grid-cols-2">
            {profiles.map((p) => (
                <li key={p.id}>
                    <ProfileCard
                        profile={p}
                        linkDepartment={linkDepartment}
                        score={
                            SHOW_RECORD_SCORE_PUBLICLY
                                ? recordScore(p).score
                                : undefined
                        }
                    />
                </li>
            ))}
        </ul>
    );
}
