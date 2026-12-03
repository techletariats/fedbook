import Image from 'next/image';
import Link from 'next/link';

import { Card } from '@/components/atoms/card';
import {
    locationLabel,
    photoSrc,
    profilePath,
    type Profile,
} from '@/lib/profiles';

/** One profile in a list: photo, name, title, department and place. The whole card is the link. */
export function ProfileCard({ profile }: { profile: Profile }) {
    return (
        <Card
            size="sm"
            className="relative flex-row items-center gap-3 px-3 focus-within:ring-3 focus-within:ring-ring hover:bg-muted/50"
        >
            <Image
                src={photoSrc(profile)}
                alt=""
                width={64}
                height={64}
                className="size-16 shrink-0 rounded-lg object-cover grayscale"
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
                <p className="text-muted-foreground">{profile.department}</p>
                {profile.state && (
                    <p className="text-muted-foreground">
                        {locationLabel(profile)}
                    </p>
                )}
            </div>
        </Card>
    );
}

export function ProfileList({ profiles }: { profiles: Profile[] }) {
    return (
        <ul className="grid gap-3 sm:grid-cols-2">
            {profiles.map((p) => (
                <li key={p.id}>
                    <ProfileCard profile={p} />
                </li>
            ))}
        </ul>
    );
}
