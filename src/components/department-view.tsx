import Link from 'next/link';
import { Globe, MapPin, Users } from 'lucide-react';

import { OutLink } from '@/components/media-links';
import { ProfileList } from '@/components/profile-card';
import {
    DEPARTMENT_LINK_TYPES,
    officerStandings,
    standingSummary,
    type Department,
} from '@/lib/departments';
import { formatDate, locationLabel, siteName } from '@/lib/profiles';
import { SHOW_RECORD_SCORE_PUBLICLY } from '@/lib/record-score';

/** A department's page: what it is, its official links, news about it, and its profiles. */
export function DepartmentView({ department }: { department: Department }) {
    const { about, profiles, website } = department;
    const place = locationLabel(department);
    // "4 profiles · 3 harm · 1 commended", the score bar's split, from the profiles on the page.
    const summary = standingSummary(
        officerStandings(profiles),
        SHOW_RECORD_SCORE_PUBLICLY
    );
    const news = department.links.filter((l) => l.type === 'news');
    const links = [
        ...department.links
            .filter((l) => l.type !== 'news')
            .map((l) => ({
                url: l.url,
                label: l.title || DEPARTMENT_LINK_TYPES[l.type].label,
            })),
    ];

    return (
        <article className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-12">
            <nav aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                    <li>
                        <Link
                            href="/departments"
                            className="underline underline-offset-4"
                        >
                            Departments
                        </Link>
                    </li>
                    <li
                        aria-current="page"
                        className="before:me-1 before:content-['/']"
                    >
                        {department.name}
                    </li>
                </ol>
            </nav>

            {/* Desktop: the department on the left, its officers' cards beside it from the top,
                like a profile's side cards. Phones: name, then the cards, then links and news. */}
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:items-start">
                <header className="flex flex-col gap-2 lg:col-start-1 lg:row-start-1">
                    <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                        {department.name}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                        {place && (
                            <p className="flex items-center gap-1.5">
                                <MapPin
                                    aria-hidden
                                    className="size-4 shrink-0"
                                />
                                <span className="sr-only">Location: </span>
                                {place}
                            </p>
                        )}
                        {website && (
                            <p className="flex items-center gap-1.5">
                                <Globe
                                    aria-hidden
                                    className="size-4 shrink-0"
                                />
                                <OutLink href={website}>
                                    Official website
                                </OutLink>
                            </p>
                        )}
                        <p className="flex items-center gap-1.5 text-muted-foreground">
                            <Users aria-hidden className="size-4 shrink-0" />
                            <span>
                                {summary.map((part, i) => (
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
                    </div>
                </header>

                {profiles.length > 0 && (
                    <aside
                        aria-labelledby="profiles"
                        className="flex min-w-0 flex-col gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1"
                    >
                        <div className="flex flex-col gap-1">
                            <h2
                                id="profiles"
                                className="font-heading text-xl font-semibold"
                            >
                                Profiles on Fedbook ({profiles.length})
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Listed by where they were at the time of what
                                they&apos;re known for. They may not be there
                                now.
                            </p>
                        </div>
                        <ProfileList profiles={profiles} side />
                    </aside>
                )}

                <div className="flex min-w-0 flex-col gap-8 lg:col-start-1 lg:row-start-2">
                    {!about && links.length === 0 && news.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                            No about, links or news for this department yet.
                        </p>
                    )}
                    {about && (
                        <section
                            aria-labelledby="about"
                            className="flex flex-col gap-2"
                        >
                            <h2
                                id="about"
                                className="font-heading text-xl font-semibold"
                            >
                                About
                            </h2>
                            <p className="leading-relaxed">{about.text}</p>
                            <p className="text-sm text-muted-foreground">
                                Source:{' '}
                                <OutLink href={about.url}>
                                    {about.source}
                                </OutLink>
                            </p>
                        </section>
                    )}

                    {links.length > 0 && (
                        <section
                            aria-labelledby="links"
                            className="flex flex-col gap-3"
                        >
                            <h2
                                id="links"
                                className="font-heading text-xl font-semibold"
                            >
                                Links
                            </h2>
                            <ul className="flex flex-wrap gap-2">
                                {links.map(({ url, label }) => (
                                    <li key={url}>
                                        <OutLink
                                            href={url}
                                            className="block rounded-2xl border border-control px-3 py-1 text-sm underline underline-offset-4 hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                                        >
                                            {label}
                                        </OutLink>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    {news.length > 0 && (
                        <section
                            aria-labelledby="news"
                            className="flex flex-col gap-4"
                        >
                            <h2
                                id="news"
                                className="font-heading text-xl font-semibold"
                            >
                                News
                            </h2>
                            <ul className="flex flex-col gap-4">
                                {news.map((n) => (
                                    <li
                                        key={n.url}
                                        className="flex flex-col gap-1 rounded-xl p-4 ring-1 ring-foreground/10"
                                    >
                                        <p className="text-sm text-muted-foreground">
                                            {siteName(n.url)} ·{' '}
                                            <time dateTime={n.date}>
                                                {formatDate(n.date)}
                                            </time>
                                        </p>
                                        <OutLink
                                            href={n.url}
                                            className="font-medium underline underline-offset-4"
                                        >
                                            {n.title}
                                        </OutLink>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>
            </div>
        </article>
    );
}
