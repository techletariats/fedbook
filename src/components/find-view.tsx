import Form from 'next/form';
import Link from 'next/link';
import { X } from 'lucide-react';

import { FilterPanel } from '@/components/filter-panel';
import { ProfileList } from '@/components/profile-card';
import {
    activeFilterCount,
    chosenFilters,
    FILTER_PARAMS,
    filterOptions,
    filterProfiles,
    findHref,
    parseFilters,
    resetFilters,
    resultsSummary,
    tagLabel,
    withoutFilter,
} from '@/lib/filters';
import { parseLocation } from '@/lib/location';
import { getProfiles } from '@/lib/profile-store';
import {
    PUBLIC_ROLES,
    ROLE_CHOICE,
    ROLES,
    STATES,
    findPath,
    type Role,
} from '@/lib/profiles';

type SearchParams = Record<string, string | string[] | undefined>;

const FORM_ID = 'find-form';

const chipClass =
    'inline-flex min-h-8 items-center gap-1 rounded-full border border-control px-3 py-1 text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none';

/**
 * /find (everyone) and /find/<role> (one role): the search, the filters and the results. On a
 * role's page the role is the path, so the role filter is hidden and every link keeps the role.
 * While police are the only public role (ROLE_CHOICE off) there's only /find, with no category
 * links and no role filter.
 */
export async function FindView({
    role,
    searchParams,
}: {
    role?: Role;
    searchParams: SearchParams;
}) {
    const parsed = parseFilters(searchParams);
    // What the URL asks for, minus a role the path already fixes.
    const filters = role ? { ...parsed, roles: [] } : parsed;
    const everyone = await getProfiles();
    const pool = role ? everyone.filter((p) => p.role === role) : everyone;
    const results = filterProfiles(pool, filters);
    const active = activeFilterCount(filters);
    const chosen = chosenFilters(filters);
    const options = filterOptions(pool, filters);
    if (role) options.roles = [];
    const href = (f: typeof filters) => findHref(f, role);

    // Category links keep the search and the other filters, and count what they would show.
    const beyondRole = filterProfiles(everyone, { ...filters, roles: [] });
    const categories: { role?: Role; label: string; count: number }[] = [
        { label: 'Everyone', count: beyondRole.length },
        ...PUBLIC_ROLES.map((r) => ({
            role: r,
            label: ROLES[r].label,
            count: beyondRole.filter((p) => p.role === r).length,
        })),
    ];
    // Says what the page is, for people and search engines (Jade, 2026-12-20: "not just Find").
    const place = parseLocation(filters.location);
    // With one tag (a pill on a profile links here), the heading names it (Jade, 2026-12-21).
    const tag = filters.tags.length === 1 ? tagLabel(filters.tags[0]) : '';
    const heading = `${role ? ROLES[role].label : 'Police'} accountability records${tag ? ` tagged “${tag}”` : ''}${place ? ` in ${STATES[place]}` : ''}`;

    return (
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12">
            <div className="flex max-w-3xl flex-col gap-2">
                <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                    {heading}
                </h1>
                <p className="text-lg text-muted-foreground">
                    Search police officers by name, location or status, with the
                    news, video and court records behind each profile.
                </p>
            </div>
            {/* The fields live in the filter panel and join this form through their form attribute. */}
            <Form id={FORM_ID} action={findPath(role)} scroll={false}>
                {/* The panel has no tag field, so applying filters keeps the tag. */}
                {filters.tags.map((t) => (
                    <input
                        key={t}
                        type="hidden"
                        name={FILTER_PARAMS.tags}
                        value={t}
                    />
                ))}
            </Form>
            <div className="flex max-w-3xl flex-col gap-4 empty:hidden">
                {ROLE_CHOICE && (
                    <nav aria-label="Categories">
                        <ul className="flex flex-wrap gap-2">
                            {categories.map((c) => (
                                <li key={c.label}>
                                    <Link
                                        href={findHref(
                                            { ...filters, roles: [] },
                                            c.role
                                        )}
                                        aria-current={
                                            c.role === role ? 'page' : undefined
                                        }
                                        className="block rounded-full border border-control px-3 py-1 text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none aria-[current=page]:bg-foreground aria-[current=page]:text-background"
                                    >
                                        {c.label}{' '}
                                        <span className="tabular-nums">
                                            ({c.count})
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                )}
            </div>
            <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
                <section
                    aria-labelledby="filters-heading"
                    className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto"
                >
                    <h2 id="filters-heading" className="sr-only">
                        Filters
                    </h2>
                    <FilterPanel
                        formId={FORM_ID}
                        options={options}
                        params={FILTER_PARAMS}
                        location={filters.location}
                        harm={filters.harm}
                        query={filters.q}
                        submitLabel="Apply filters"
                        applyWhenChanged
                        title="Search and filters"
                        activeCount={active}
                        resetHref={href(resetFilters(filters))}
                        resultsCount={results.length}
                        openOnWide
                    />
                </section>
                <section
                    aria-labelledby="results-heading"
                    className="flex min-w-0 flex-col gap-4"
                >
                    <h2
                        id="results-heading"
                        tabIndex={-1}
                        className="sr-only scroll-mt-20"
                    >
                        Results
                    </h2>
                    <p role="status" className="text-sm text-muted-foreground">
                        {resultsSummary(results.length, pool.length, filters)}
                    </p>
                    {chosen.length > 0 && (
                        <div className="flex flex-col gap-2">
                            <p id="chosen-heading" className="sr-only">
                                Chosen filters
                            </p>
                            <ul
                                aria-labelledby="chosen-heading"
                                className="flex flex-wrap items-center gap-2"
                            >
                                {chosen.map((c) => (
                                    <li key={`${c.group}-${c.value}`}>
                                        <Link
                                            href={href(
                                                withoutFilter(
                                                    filters,
                                                    c.group,
                                                    c.value
                                                )
                                            )}
                                            scroll={false}
                                            className={chipClass}
                                        >
                                            <span className="sr-only">
                                                Remove filter:{' '}
                                            </span>
                                            {c.label}
                                            <X
                                                aria-hidden
                                                className="size-3.5"
                                            />
                                        </Link>
                                    </li>
                                ))}
                                <li>
                                    <Link
                                        href={href(resetFilters(filters))}
                                        scroll={false}
                                        className="inline-flex min-h-8 items-center px-1 text-sm underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                                    >
                                        Reset filters
                                    </Link>
                                </li>
                            </ul>
                        </div>
                    )}
                    {results.length > 0 ? (
                        <ProfileList profiles={results} />
                    ) : (
                        <p>
                            No profiles match.{' '}
                            {/^\d+$/.test(filters.q)
                                ? 'Fedbook doesn’t list badge numbers, so try a name, '
                                : filters.tags.length > 0 &&
                                    active === filters.tags.length &&
                                    !filters.q
                                  ? 'Try another tag from a profile, '
                                  : active > 0
                                    ? 'Try removing a filter, '
                                    : 'Try a last name, a city’s department, or a word like “shooting”, '}
                            or{' '}
                            <Link
                                href={findPath(role)}
                                className="underline underline-offset-4"
                            >
                                {role
                                    ? `see every profile in ${ROLES[role].label}`
                                    : 'see every profile'}
                            </Link>
                            .
                        </p>
                    )}
                </section>
            </div>
        </div>
    );
}
