import type { Metadata } from 'next';

import { ProfileList } from '@/components/profile-card';
import { SearchForm } from '@/components/search-form';
import { allProfiles, searchProfiles } from '@/lib/profiles';

export const metadata: Metadata = {
    title: 'Browse profiles',
    description:
        'Search every profile on Fedbook by name, department or keyword.',
};

export default async function BrowsePage(props: PageProps<'/browse'>) {
    const { q } = await props.searchParams;
    const query = typeof q === 'string' ? q.trim() : '';
    const results = searchProfiles(allProfiles(), query);

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-12">
            <h1 className="font-heading text-3xl font-semibold tracking-tight">
                Browse profiles
            </h1>
            <SearchForm key={query} defaultValue={query} />
            <p role="status" className="text-sm text-muted-foreground">
                {query
                    ? `${results.length} ${results.length === 1 ? 'profile matches' : 'profiles match'} “${query}”`
                    : `${results.length} profiles`}
            </p>
            {results.length > 0 ? (
                <ProfileList profiles={results} />
            ) : (
                <p>
                    No profiles match. Try a last name, a city&apos;s
                    department, or a word like “shooting”.
                </p>
            )}
        </div>
    );
}
