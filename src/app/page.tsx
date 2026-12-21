import Link from 'next/link';

import { Button } from '@/components/atoms/button';
import { FilterPanel } from '@/components/filter-panel';
import { LegacyHashRedirect } from '@/components/legacy-hash-redirect';
import { BrowseAllCard, ProfileList } from '@/components/profile-card';
import { SearchForm } from '@/components/search-form';
import { EMPTY_FILTERS, FILTER_PARAMS, filterOptions } from '@/lib/filters';
import { findPath, recentlyAdded } from '@/lib/profiles';
import { getProfiles } from '@/lib/profile-store';
import { SUBMIT_URL } from '@/lib/site';

const FORM_ID = 'home-form';

// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

export default async function HomePage() {
    const everyone = await getProfiles();
    const newest = recentlyAdded(everyone, 5);

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-12 px-4 py-12">
            <LegacyHashRedirect />
            <section aria-labelledby="intro" className="flex flex-col gap-4">
                <h1
                    id="intro"
                    className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
                >
                    Name and badge number.
                </h1>
                <p className="text-lg text-muted-foreground">
                    Ask an officer for it, then look them up. Fedbook collects
                    the news, video and court records on police officers, with
                    every source linked.
                </p>
                <SearchForm id={FORM_ID} placeholder="Name or badge number">
                    <Button
                        asChild
                        variant="outline"
                        size="lg"
                        className="min-h-10 flex-1 sm:flex-none"
                    >
                        <Link href={findPath()}>Browse all</Link>
                    </Button>
                </SearchForm>
                <FilterPanel
                    formId={FORM_ID}
                    options={filterOptions(everyone, EMPTY_FILTERS)}
                    params={FILTER_PARAMS}
                    activeCount={0}
                    resetHref="/find"
                    title="Filter by location or status"
                    submitLabel="Show profiles"
                />
            </section>

            <section aria-labelledby="newest" className="flex flex-col gap-4">
                <div className="flex items-baseline justify-between gap-4">
                    <h2
                        id="newest"
                        className="font-heading text-xl font-semibold"
                    >
                        Recently added
                    </h2>
                    <Link
                        href={findPath()}
                        className="text-sm underline underline-offset-4"
                    >
                        See all {everyone.length} profiles
                    </Link>
                </div>
                <ProfileList
                    profiles={newest}
                    after={
                        <BrowseAllCard
                            href={findPath()}
                            label={`Browse all ${everyone.length} profiles`}
                        />
                    }
                />
                <p className="text-sm">
                    <Link
                        href="/departments"
                        className="underline underline-offset-4"
                    >
                        Browse by department
                    </Link>
                </p>
            </section>

            <section
                aria-labelledby="suggest"
                className="flex flex-col items-start gap-3 rounded-xl border p-6"
            >
                <h2 id="suggest" className="font-heading text-xl font-semibold">
                    Know someone who should be here?
                </h2>
                <p className="text-muted-foreground">
                    Suggest a profile, with links to where you read about them.
                </p>
                <Button asChild variant="outline" size="lg">
                    <a href={SUBMIT_URL} target="_blank" rel="noreferrer">
                        Suggest a profile
                        <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                </Button>
            </section>
        </div>
    );
}
