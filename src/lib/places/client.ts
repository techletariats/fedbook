import type { Place } from './types';

/** Search the places route. Plain fetch, so it can run in the browser. */
export async function fetchPlaces(
    query: string,
    signal?: AbortSignal
): Promise<Place[]> {
    const response = await fetch(
        `/api/places?${new URLSearchParams({ q: query })}`,
        { signal }
    );
    if (!response.ok)
        throw new Error(`Place search failed: ${response.status}`);
    return ((await response.json()) as { results: Place[] }).results;
}
