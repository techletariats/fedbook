import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import { FilterPanel } from '@/components/filter-panel';
import { LegacyHashRedirect } from '@/components/legacy-hash-redirect';
import { ProfileList } from '@/components/profile-card';
import { SearchForm } from '@/components/search-form';
import { EMPTY_FILTERS, FILTER_PARAMS, filterOptions } from '@/lib/filters';
import {
    ROLES,
    FEATURED_IDS,
    findById,
    findPath,
    type Profile,
    type Role,
} from '@/lib/profiles';
import { getProfiles } from '@/lib/profile-store';
import { SUBMIT_URL } from '@/lib/site';

const FORM_ID = 'home-form';

/** The categories on the home page, in Jade's order (2026-12-05), with who's in each. */
const CATEGORIES: { role: Role; who: string }[] = [
    { role: 'police', who: 'Officers, sheriffs, deputies and troopers' },
    { role: 'politicians', who: 'Governors, mayors and legislators' },
    { role: 'prosecutors', who: 'District attorneys and attorneys general' },
    { role: 'judges', who: 'Judges and magistrates' },
];

// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

export default async function HomePage() {
    const everyone = await getProfiles();
    const featured = FEATURED_IDS.map((id) => findById(everyone, id)).filter(
        (p): p is Profile => !!p
    );
    const countOf = (role: Role) =>
        everyone.filter((p) => p.role === role).length;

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
                    It&apos;s what you ask an officer for. Fedbook is the record
                    that comes after: police and government employees, with the
                    news, video and court records behind every profile, so you
                    can read them for yourself.
                </p>
                <SearchForm id={FORM_ID} placeholder="Name or badge number" />
                <FilterPanel
                    formId={FORM_ID}
                    options={filterOptions(everyone, EMPTY_FILTERS)}
                    params={FILTER_PARAMS}
                    activeCount={0}
                    resetHref="/find"
                    title="Filter by role, state, status or topic"
                    submitLabel="Show profiles"
                />
            </section>

            <section
                aria-labelledby="categories"
                className="flex flex-col gap-4"
            >
                <h2
                    id="categories"
                    className="font-heading text-xl font-semibold"
                >
                    Browse by category
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                    {CATEGORIES.map(({ role, who }) => {
                        const count = countOf(role);
                        return (
                            <li key={role}>
                                <Link
                                    href={findPath(role)}
                                    className="group flex h-full items-center gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                        <span className="font-heading text-base font-medium underline underline-offset-4">
                                            {ROLES[role].label}
                                        </span>
                                        <span className="text-sm text-muted-foreground">
                                            {who}
                                        </span>
                                    </span>
                                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                                        {count}
                                        {count === 1 ? ' profile' : ' profiles'}
                                    </span>
                                    <ArrowRight
                                        aria-hidden
                                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                                    />
                                </Link>
                            </li>
                        );
                    })}
                </ul>
                <p className="text-sm">
                    <Link
                        href="/departments"
                        className="underline underline-offset-4"
                    >
                        Browse by department
                    </Link>
                </p>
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
                        href={findPath()}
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
