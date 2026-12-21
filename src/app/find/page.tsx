import type { Metadata } from 'next';

import { FindView } from '@/components/find-view';
import { parseLocation } from '@/lib/location';
import { STATES } from '@/lib/profiles';

/** "Police accountability records", or "… in Texas" when the location names a state. */
export async function generateMetadata(
    props: PageProps<'/find'>
): Promise<Metadata> {
    const { location } = await props.searchParams;
    const state = parseLocation(typeof location === 'string' ? location : '');
    const where = state ? ` in ${STATES[state]}` : '';
    return {
        title: `Police accountability records${where}`,
        description: `Search police officers${where} by name, department or keyword, with the news, video and court records behind every profile.`,
        alternates: { canonical: '/find' },
    };
}

/**
 * Everyone: the general search. Filters live in the URL (?q=&location=&status=, and &role=
 * when more than one role is public).
 */
export default async function FindPage(props: PageProps<'/find'>) {
    return <FindView searchParams={await props.searchParams} />;
}
