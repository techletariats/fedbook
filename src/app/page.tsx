import Link from 'next/link';

import { Button } from '@/components/atoms/button';
import { FilterPanel } from '@/components/filter-panel';
import { LegacyHashRedirect } from '@/components/legacy-hash-redirect';
import { BrowseAllCard, ProfileList } from '@/components/profile-card';
import { SearchForm } from '@/components/search-form';
import { EMPTY_FILTERS, FILTER_PARAMS, filterOptions } from '@/lib/filters';
import { findPath, recentlyAdded } from '@/lib/profiles';
import { getProfiles } from '@/lib/profile-store';

const FORM_ID = 'home-form';

// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

export default async function HomePage() {
    const everyone = await getProfiles();
    const newest = recentlyAdded(everyone, 5);

    return (
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-12">
            <LegacyHashRedirect />
            <section
                aria-labelledby="intro"
                className="flex flex-col items-center gap-4 text-center sm:rounded-2xl sm:border sm:bg-card sm:px-8 sm:py-16"
            >
                <h1
                    id="intro"
                    className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-5xl"
                >
                    This is what democracy looks like.
                </h1>
                <p className="max-w-2xl text-lg text-balance text-muted-foreground">
                    Fedbook collects the news, video and court records on police
                    officers, with every source linked.
                </p>
                <div className="mt-4 flex w-full max-w-2xl flex-col gap-3 text-left">
                    <SearchForm
                        id={FORM_ID}
                        placeholder="Name, department or keyword"
                    >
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
                </div>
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
                    wide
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
        </div>
    );
}
