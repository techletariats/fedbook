import Link from 'next/link';

import { Button } from '@/components/atoms/button';
import { FilterPanel } from '@/components/filter-panel';
import { LegacyHashRedirect } from '@/components/legacy-hash-redirect';
import { BrowseAllCard, ProfileList } from '@/components/profile-card';
import { SearchForm } from '@/components/search-form';
import {
    COMMENDED_FILTERS,
    EMPTY_FILTERS,
    FILTER_PARAMS,
    HIGH_HARM,
    HIGH_HARM_FILTERS,
    filterOptions,
    filterProfiles,
    findHref,
} from '@/lib/filters';
import { findPath, recentlyAdded, type Profile } from '@/lib/profiles';
import { getProfiles } from '@/lib/profile-store';
import { SHOW_RECORD_SCORE_PUBLICLY } from '@/lib/record-score';

/** How many cards each "Recently added" section shows, before its "Browse all" card. */
const RECENT_COUNT = 5;

/**
 * One "Recently added" section: the newest cards of a list, a "See all" link by the heading and
 * a "Browse all" card at the end. Left out when the list is empty.
 */
function RecentSection({
    id,
    heading,
    profiles,
    href,
    seeAll,
    browseAll,
}: {
    id: string;
    heading: string;
    profiles: Profile[];
    href: string;
    seeAll: string;
    browseAll: string;
}) {
    if (profiles.length === 0) return null;
    return (
        <section aria-labelledby={id} className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-4">
                <h2 id={id} className="font-heading text-xl font-semibold">
                    {heading}
                </h2>
                <Link
                    href={href}
                    className="shrink-0 text-sm underline underline-offset-4"
                >
                    {seeAll}
                </Link>
            </div>
            <ProfileList
                wide
                profiles={recentlyAdded(profiles, RECENT_COUNT)}
                after={<BrowseAllCard href={href} label={browseAll} />}
            />
        </section>
    );
}

const FORM_ID = 'home-form';

// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

export default async function HomePage() {
    const everyone = await getProfiles();
    const newest = recentlyAdded(everyone, RECENT_COUNT);
    // Jade, 2026-12-20: recently added with high harm ("above 50": HIGH_HARM, 50-100, so no score
    // above 50 is left out by the steps of 5) and recently added commended. Each section, its count
    // and its link use the same /find filters.
    const highHarm = SHOW_RECORD_SCORE_PUBLICLY
        ? filterProfiles(everyone, HIGH_HARM_FILTERS)
        : [];
    const commended = filterProfiles(everyone, COMMENDED_FILTERS);
    const profilesWord = (n: number) => (n === 1 ? 'profile' : 'profiles');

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
                        title={
                            SHOW_RECORD_SCORE_PUBLICLY
                                ? 'Filter by location, status or harm level'
                                : 'Filter by location or status'
                        }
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

            <RecentSection
                id="newest-high-harm"
                heading="Recently added: high harm"
                profiles={highHarm}
                href={findHref(HIGH_HARM_FILTERS)}
                seeAll={`See all ${highHarm.length}`}
                browseAll={`Browse all ${highHarm.length} ${profilesWord(highHarm.length)} at harm level ${HIGH_HARM[0]}+`}
            />
            <RecentSection
                id="newest-commended"
                heading="Recently added: commended"
                profiles={commended}
                href={findHref(COMMENDED_FILTERS)}
                seeAll={`See all ${commended.length}`}
                browseAll={`Browse all ${commended.length} commended ${profilesWord(commended.length)}`}
            />
        </div>
    );
}
