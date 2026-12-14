import Image from 'next/image';
import Link from 'next/link';

import { Card } from '@/components/atoms/card';
import { departmentPath } from '@/lib/department-data';
import {
    avatarPhoto,
    locationLabel,
    photoSrc,
    profilePath,
    type Profile,
} from '@/lib/profiles';

/**
 * One profile in a list: photo, name, title, department, district and place. The whole card is
 * the link, stretched from the name. The department is its own link, beside the name's in the
 * markup (never inside it) and above the stretched area, so both work by mouse, touch and
 * keyboard. `linkDepartment={false}` leaves it as text, for the department's own page. The photo
 * is decorative here (the name follows it); its credit is on the profile.
 */
export function ProfileCard({
    profile,
    linkDepartment = true,
}: {
    profile: Profile;
    linkDepartment?: boolean;
}) {
    // Headshots are black and white; licensed photos stay in color, since changing a CC work
    // would need noting (Documentation/Current State).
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
                className={`size-16 shrink-0 rounded-lg object-cover ${licensed ? 'object-[50%_20%]' : 'grayscale'}`}
            />
            <div className="min-w-0">
                <h3 className="font-heading text-base font-medium">
                    <Link
                        href={profilePath(profile)}
                        className="outline-none after:absolute after:inset-0"
                    >
                        {profile.name}
                    </Link>
                </h3>
                <p className="text-muted-foreground">{profile.title}</p>
                <p className="text-muted-foreground">
                    {linkDepartment ? (
                        <Link
                            href={departmentPath(profile.department)}
                            // The padding makes it at least 24px tall (WCAG 2.2 AA target size) without
                            // moving the lines around it.
                            className="relative z-10 rounded-sm box-decoration-clone py-1 underline underline-offset-4 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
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
                    <ProfileCard profile={p} linkDepartment={linkDepartment} />
                </li>
            ))}
        </ul>
    );
}
