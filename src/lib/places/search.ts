import { normalize } from './normalize';
import type { Place, PlaceDataset } from './types';

// Pure search over a place dataset. No I/O, so it's easy to test and to reuse.

export { normalize };

export const MIN_QUERY_LENGTH = 2;

function toPlace(
    dataset: PlaceDataset,
    [, name, region]: PlaceDataset['places'][number]
): Place {
    return {
        label: `${name}, ${dataset.regions[region] ?? region}`,
        state: region,
    };
}

/**
 * Find places by name. Accepts "san j", "san jose, ca", "san jose california"
 * or "springfield il". Exact names rank first, then names that start with the
 * query, then names with a word that does; ties go to the more populous place.
 */
export function searchPlaces(
    dataset: PlaceDataset,
    query: string,
    limit = 8
): Place[] {
    let cityQuery = normalize(query);
    let regionQuery = '';

    const comma = cityQuery.indexOf(',');
    if (comma >= 0) {
        regionQuery = cityQuery.slice(comma + 1).trim();
        cityQuery = cityQuery.slice(0, comma).trim();
    } else {
        // "springfield il" or "san jose california": peel a trailing region off.
        const words = cityQuery.split(/\s+/);
        for (let take = Math.min(2, words.length - 1); take >= 1; take--) {
            const tail = words.slice(-take).join(' ');
            const isRegion = Object.entries(dataset.regions).some(
                ([code, name]) =>
                    normalize(code) === tail || normalize(name) === tail
            );
            if (isRegion) {
                regionQuery = tail;
                cityQuery = words.slice(0, -take).join(' ');
                break;
            }
        }
    }
    if (cityQuery.length < MIN_QUERY_LENGTH) return [];

    const regionMatches = (code: string) => {
        if (!regionQuery) return true;
        const name = normalize(dataset.regions[code] ?? '');
        return normalize(code) === regionQuery || name.startsWith(regionQuery);
    };

    const ranked: { score: number; index: number }[] = [];
    dataset.places.forEach(([, name, region], index) => {
        if (!regionMatches(region)) return;
        const n = normalize(name);
        const score =
            n === cityQuery
                ? 0
                : n.startsWith(cityQuery)
                  ? 1
                  : n.split(/[\s-]+/).some((word) => word.startsWith(cityQuery))
                    ? 2
                    : -1;
        if (score >= 0) ranked.push({ score, index });
    });

    // Places are stored most populous first, so index breaks ties by population.
    return ranked
        .sort((a, b) => a.score - b.score || a.index - b.index)
        .slice(0, limit)
        .map(({ index }) => toPlace(dataset, dataset.places[index]));
}

/**
 * What the location picker offers: states whose name starts with the query ("tenn" gives
 * Tennessee), then cities. Each carries its state code, so a choice can filter.
 */
export function searchLocations(
    dataset: PlaceDataset,
    states: Record<string, string>,
    query: string,
    limit = 8
): Place[] {
    const q = normalize(query);
    const matchingStates: Place[] =
        q.length < MIN_QUERY_LENGTH || q.includes(',')
            ? []
            : Object.entries(states)
                  .filter(([, name]) => normalize(name).startsWith(q))
                  .map(([state, label]) => ({ label, state }));
    return [...matchingStates, ...searchPlaces(dataset, query, limit)].slice(
        0,
        limit
    );
}
