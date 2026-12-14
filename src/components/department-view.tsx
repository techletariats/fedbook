import Link from 'next/link';
import { MapPin } from 'lucide-react';

import { OutLink } from '@/components/media-section';
import { ProfileList } from '@/components/profile-card';
import { DEPARTMENT_LINK_TYPES, type Department } from '@/lib/departments';
import { formatDate, locationLabel, siteName } from '@/lib/profiles';

/** A department's page: what it is, its official links, news about it, and its profiles. */
export function DepartmentView({ department }: { department: Department }) {
    const { about, profiles, website } = department;
    const place = locationLabel(department);
    const news = department.links.filter((l) => l.type === 'news');
    const links = [
        ...(website ? [{ url: website, label: 'Official website' }] : []),
        ...department.links
            .filter((l) => l.type !== 'news')
            .map((l) => ({
                url: l.url,
                label: l.title || DEPARTMENT_LINK_TYPES[l.type].label,
            })),
    ];

    return (
        <article className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12">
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

            <header className="flex flex-col gap-1">
                <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance">
                    {department.name}
                </h1>
                {place && (
                    <p className="flex items-center gap-1.5">
                        <MapPin aria-hidden className="size-4 shrink-0" />
                        <span className="sr-only">Location: </span>
                        {place}
                    </p>
                )}
            </header>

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
                        <OutLink href={about.url}>{about.source}</OutLink>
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
                                    {label}{' '}
                                </OutLink>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {profiles.length > 0 && (
                <section
                    aria-labelledby="profiles"
                    className="flex flex-col gap-3"
                >
                    <h2
                        id="profiles"
                        className="font-heading text-xl font-semibold"
                    >
                        Profiles on Fedbook ({profiles.length})
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Listed by where they were at the time of what
                        they&apos;re known for. They may not be there now.
                    </p>
                    <ProfileList profiles={profiles} linkDepartment={false} />
                </section>
            )}

            {news.length > 0 && (
                <section aria-labelledby="news" className="flex flex-col gap-4">
                    <h2
                        id="news"
                        className="font-heading text-xl font-semibold"
                    >
                        News about the department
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
        </article>
    );
}
