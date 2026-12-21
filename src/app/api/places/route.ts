import { NextResponse, type NextRequest } from 'next/server';

import { searchPlaces } from '@/lib/places';

// GET /api/places?q=nash → { results: [{ label: "Nashville, Tennessee", state: "TN" }] }
// Public, static data, so browsers and the CDN cache it.
export async function GET(request: NextRequest) {
    const query = (request.nextUrl.searchParams.get('q') ?? '').slice(0, 100);
    return NextResponse.json(
        { results: searchPlaces(query, 8) },
        {
            headers: {
                'Cache-Control':
                    'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
            },
        }
    );
}
