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
import {
    MAX_SCORE,
    SCORE_LABEL,
    SCORE_SHORT_LABEL,
    SHOW_RECORD_SCORE_PUBLICLY,
} from '@/lib/record-score';

/** How many cards each homepage section shows, newest first, before its "Browse all" card. */
const SECTION_COUNT = 5;

/**
 * One homepage section: a heading with a "See all" link, a one-line description, the newest cards
 * of a list and a "Browse all" card at the end. Left out when the list is empty.
 */
function HomeSection({
    id,
    heading,
    description,
    profiles,
    href,
    seeAll,
    browseAll,
}: {
    id: string;
    heading: string;
    description: string;
    profiles: Profile[];
    href: string;
    seeAll: string;
    browseAll: string;
}) {
    if (profiles.length === 0) return null;
    return (
        <section aria-labelledby={id} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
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
                <p className="max-w-3xl text-sm text-pretty text-muted-foreground">
                    {description}
                </p>
            </div>
            <ProfileList
                wide
                profiles={recentlyAdded(profiles, SECTION_COUNT)}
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
    // Jade, 2026-12-21: no all-profiles "Recently added"; commendations first, then high harm, so
    // the page doesn't read as anti-police. High harm is HIGH_HARM (50-100, "above 50" from
    // 2026-12-20, so no score above 50 is left out by the steps of 5). Each section, its count and
    // its link use the same /find filters.
    const commended = filterProfiles(everyone, COMMENDED_FILTERS);
    const highHarm = SHOW_RECORD_SCORE_PUBLICLY
        ? filterProfiles(everyone, HIGH_HARM_FILTERS)
        : [];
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
                    Public servants, public record.
                </h1>
                <p className="max-w-2xl text-lg text-balance text-muted-foreground">
                    Fedbook collects the news, video and court records on police
                    officers, from commendations to documented harm, with every
                    source linked.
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

            <HomeSection
                id="commended"
                heading="Commended officers"
                description="Officers recognized for exceptional work, community service or another honor, with every commendation linked to its source."
                profiles={commended}
                href={findHref(COMMENDED_FILTERS)}
                seeAll={`See all ${commended.length}`}
                browseAll={`Browse all ${commended.length} commended ${profilesWord(commended.length)}`}
            />
            <HomeSection
                id="high-harm"
                heading={`High ${SCORE_LABEL.toLowerCase()}`}
                description={`Officers with a ${SCORE_SHORT_LABEL.toLowerCase()} of ${HIGH_HARM[0]} or more out of ${MAX_SCORE}, scored only from sourced incidents in their record.`}
                profiles={highHarm}
                href={findHref(HIGH_HARM_FILTERS)}
                seeAll={`See all ${highHarm.length}`}
                browseAll={`Browse all ${highHarm.length} ${profilesWord(highHarm.length)} at harm level ${HIGH_HARM[0]}+`}
            />

            <p className="text-sm">
                <Link
                    href="/departments"
                    className="underline underline-offset-4"
                >
                    Browse by department
                </Link>
            </p>
        </div>
    );
}
