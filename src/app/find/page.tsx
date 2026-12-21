import type { Metadata } from 'next';

import { FindView } from '@/components/find-view';

export const metadata: Metadata = {
    title: 'Find',
    description:
        'Search every police officer on Fedbook by name, department or keyword, and filter by state, status or topic.',
    alternates: { canonical: '/find' },
};

/**
 * Everyone: the general search. Filters live in the URL (?q=&state=&status=&topic=, and &role=
 * when more than one role is public).
 */
export default async function FindPage(props: PageProps<'/find'>) {
    return <FindView searchParams={await props.searchParams} />;
}
