import type { Metadata } from 'next';

import { FindView } from '@/components/find-view';

export const metadata: Metadata = {
    title: 'Find',
    description:
        'Search every profile on Fedbook by name, department or keyword, and filter by role, state, status or topic.',
    alternates: { canonical: '/find' },
};

/** Everyone: the general search. Filters live in the URL (?q=&role=&state=&status=&topic=). */
export default async function FindPage(props: PageProps<'/find'>) {
    return <FindView searchParams={await props.searchParams} />;
}
