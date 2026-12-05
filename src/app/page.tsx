import Link from 'next/link';

import { Button } from '@/components/atoms/button';
import { FilterPanel } from '@/components/filter-panel';
import { LegacyHashRedirect } from '@/components/legacy-hash-redirect';
import { ProfileList } from '@/components/profile-card';
import { SearchForm } from '@/components/search-form';
import { EMPTY_FILTERS, FILTER_PARAMS, filterOptions } from '@/lib/filters';
import {
    allProfiles,
    FEATURED_IDS,
    findProfile,
    type Profile,
} from '@/lib/profiles';
import { SUBMIT_URL } from '@/lib/site';

const FORM_ID = 'home-form';

export default function HomePage() {
    const featured = FEATURED_IDS.map(findProfile).filter(
        (p): p is Profile => !!p
    );

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-12 px-4 py-12">
            <LegacyHashRedirect />
            <section aria-labelledby="intro" className="flex flex-col gap-4">
                <h1
                    id="intro"
                    className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
                >
                    Look up the record of police and government employees
                </h1>
                <p className="text-lg text-muted-foreground">
                    Fedbook is an accountability index. Each profile links to
                    the news, video and records it&apos;s based on, so you can
                    read them for yourself.
                </p>
                <SearchForm id={FORM_ID} />
                <FilterPanel
                    formId={FORM_ID}
                    options={filterOptions(allProfiles(), EMPTY_FILTERS)}
                    params={FILTER_PARAMS}
                    activeCount={0}
                    resetHref="/browse"
                    title="Filter by role, state, status or topic"
                    submitLabel="Show profiles"
                />
            </section>

            <section aria-labelledby="featured" className="flex flex-col gap-4">
                <div className="flex items-baseline justify-between gap-4">
                    <h2
                        id="featured"
                        className="font-heading text-xl font-semibold"
                    >
                        Featured profiles
                    </h2>
                    <Link
                        href="/browse"
                        className="text-sm underline underline-offset-4"
                    >
                        See all profiles
                    </Link>
                </div>
                <ProfileList profiles={featured} />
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
