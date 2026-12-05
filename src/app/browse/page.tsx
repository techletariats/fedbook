import type { Metadata } from 'next';
import Link from 'next/link';
import { X } from 'lucide-react';

import { FilterPanel } from '@/components/filter-panel';
import { ProfileList } from '@/components/profile-card';
import { SearchForm } from '@/components/search-form';
import {
    activeFilterCount,
    browseHref,
    chosenFilters,
    FILTER_PARAMS,
    filterOptions,
    filterProfiles,
    parseFilters,
    resetFilters,
    resultsSummary,
    withoutFilter,
} from '@/lib/filters';
import { allProfiles } from '@/lib/profiles';

export const metadata: Metadata = {
    title: 'Browse profiles',
    description:
        'Search every profile on Fedbook by name, department or keyword, and filter by role, state, status or topic.',
};

const FORM_ID = 'browse-form';

export default async function BrowsePage(props: PageProps<'/browse'>) {
    const filters = parseFilters(await props.searchParams);
    const everyone = allProfiles();
    const results = filterProfiles(everyone, filters);
    const active = activeFilterCount(filters);
    const chosen = chosenFilters(filters);

    return (
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12">
            <h1 className="font-heading text-3xl font-semibold tracking-tight">
                Browse profiles
            </h1>
            <div className="max-w-3xl">
                <SearchForm id={FORM_ID} defaultValue={filters.q} keepScroll />
            </div>
            <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
                <section aria-labelledby="filters-heading">
                    <h2 id="filters-heading" className="sr-only">
                        Filters
                    </h2>
                    <FilterPanel
                        formId={FORM_ID}
                        options={filterOptions(everyone, filters)}
                        params={FILTER_PARAMS}
                        activeCount={active}
                        resetHref={browseHref(resetFilters(filters))}
                        autoSubmit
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
                        {resultsSummary(
                            results.length,
                            everyone.length,
                            filters
                        )}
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
                                            href={browseHref(
                                                withoutFilter(
                                                    filters,
                                                    c.group,
                                                    c.value
                                                )
                                            )}
                                            scroll={false}
                                            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-control px-3 py-1 text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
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
                                        href={browseHref(resetFilters(filters))}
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
                            {active > 0
                                ? 'Try removing a filter, '
                                : 'Try a last name, a city’s department, or a word like “shooting”, '}
                            or{' '}
                            <Link
                                href="/browse"
                                className="underline underline-offset-4"
                            >
                                see every profile
                            </Link>
                            .
                        </p>
                    )}
                </section>
            </div>
        </div>
    );
}
