import Image from 'next/image';
import Link from 'next/link';
import { Building2, ExternalLink, MapPin, Signpost } from 'lucide-react';

import { LiteYouTube } from '@/components/lite-youtube';
import { MediaSection, PhotoCredit } from '@/components/media-section';
import { departmentPath } from '@/lib/department-data';
import {
    EVENT_TYPES,
    ROLES,
    avatarPhoto,
    STATES,
    STATUSES,
    formatDate,
    formatMoney,
    listPath,
    locationLabel,
    photoSrc,
    siteName,
    youTubeId,
    type Profile,
} from '@/lib/profiles';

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

/** The whole profile page: who, where, where they stand now, what happened, and every source. */
export function ProfileView({ profile }: { profile: Profile }) {
    const role = ROLES[profile.role];
    const place = locationLabel(profile);
    const licensed = avatarPhoto(profile);

    return (
        <article className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12">
            <nav aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                    <li>
                        <Link
                            href={listPath(profile.role)}
                            className="underline underline-offset-4"
                        >
                            {role.label}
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

            <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
                {licensed ? (
                    <Image
                        src={photoSrc(profile)}
                        alt={licensed.alt}
                        width={128}
                        height={128}
                        priority
                        className="size-32 shrink-0 rounded-xl object-cover object-[50%_20%]"
                    />
                ) : (
                    <Image
                        src={photoSrc(profile)}
                        // The default picture is a placeholder, not a photo of them.
                        alt={profile.image ? `Photo of ${profile.name}` : ''}
                        width={128}
                        height={128}
                        priority
                        className="size-32 shrink-0 rounded-xl object-cover grayscale"
                    />
                )}
                <div className="flex flex-col gap-1">
                    <h1 className="font-heading text-3xl font-semibold tracking-tight">
                        {profile.name}
                    </h1>
                    <p className="text-muted-foreground">{profile.title}</p>
                    <p className="flex items-center gap-1.5">
                        <Building2 aria-hidden className="size-4 shrink-0" />
                        <span className="sr-only">Department: </span>
                        {/* The department's own website is on its page. */}
                        <Link
                            href={departmentPath(profile.department)}
                            className="underline underline-offset-4"
                        >
                            {profile.department}
                        </Link>
                    </p>
                    {profile.district && (
                        <p className="flex flex-wrap items-center gap-x-1.5">
                            <Signpost aria-hidden className="size-4 shrink-0" />
                            <span className="sr-only">District: </span>
                            {profile.district}
                            <span className="text-sm text-muted-foreground">
                                (source:{' '}
                                <SourceLink href={profile.districtUrl}>
                                    {siteName(profile.districtUrl)}
                                </SourceLink>
                                )
                            </span>
                        </p>
                    )}
                    {place && (
                        <p className="flex items-center gap-1.5">
                            <MapPin aria-hidden className="size-4 shrink-0" />
                            <span className="sr-only">Location: </span>
                            {place}
                        </p>
                    )}
                    {profile.details.length > 0 && (
                        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            {profile.details.map((d) => (
                                <div key={d.label} className="flex gap-1">
                                    <dt className="text-muted-foreground">
                                        {d.label}:
                                    </dt>
                                    <dd>{d.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    {licensed && (
                        <p className="text-xs text-muted-foreground">
                            <PhotoCredit item={licensed} />
                        </p>
                    )}
                </div>
            </header>

            {profile.status && (
                <section
                    aria-labelledby="status"
                    className="flex flex-col gap-1 rounded-xl border p-4"
                >
                    <h2
                        id="status"
                        className="text-sm font-medium text-muted-foreground"
                    >
                        Status as of {formatDate(profile.status.date)}
                    </h2>
                    <p className="font-heading text-xl font-semibold">
                        {STATUSES[profile.status.value]}
                    </p>
                    <p className="text-sm text-muted-foreground">
                        Source:{' '}
                        <SourceLink href={profile.status.url}>
                            {siteName(profile.status.url)}
                        </SourceLink>
                    </p>
                </section>
            )}

            {profile.keywords.length > 0 && (
                <section aria-labelledby="related">
                    <h2 id="related" className="sr-only">
                        Related to
                    </h2>
                    <ul className="flex flex-wrap gap-2">
                        {profile.keywords.map((k) => (
                            <li
                                key={k}
                                className="rounded-full border border-control px-3 py-1 text-sm"
                            >
                                {k}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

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
                    <p className="leading-relaxed">{profile.summary.text}</p>
                    <p className="text-sm text-muted-foreground">
                        Source:{' '}
                        <SourceLink href={profile.summary.url}>
                            {profile.summary.source}
                        </SourceLink>
                    </p>
                </section>
            )}

            {profile.events.length > 0 && (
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
                        {profile.events.map((e) => (
                            <li
                                key={`${e.date}-${e.type}-${e.url}`}
                                className="flex flex-col gap-1"
                            >
                                <p className="text-sm text-muted-foreground">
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
                                <p>{e.description}</p>
                                <p className="text-sm text-muted-foreground">
                                    Source:{' '}
                                    <SourceLink href={e.url}>
                                        {siteName(e.url)}
                                    </SourceLink>
                                </p>
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            <MediaSection profile={profile} />

            {profile.sources.length > 0 && (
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
                        {profile.sources.map((r) => {
                            const videoId = youTubeId(r.url);
                            return (
                                <li
                                    key={r.url}
                                    className="flex flex-col overflow-hidden rounded-xl ring-1 ring-foreground/10"
                                >
                                    {videoId && (
                                        <LiteYouTube
                                            videoId={videoId}
                                            title={r.title}
                                            url={r.url}
                                        />
                                    )}
                                    <div className="flex flex-col gap-1 p-4">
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
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}
        </article>
    );
}
