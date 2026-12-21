import 'server-only';

import { STATES } from '@/lib/profile-data';

import usPlaces from './data/us.json';
import { searchLocations } from './search';
import type { Place, PlaceDataset } from './types';

// Server-side access to the place data (~1 MB). Kept off the client: the picker calls
// /api/places instead.

// JSON imports widen tuples to arrays; scripts in the source repo guarantee the shape.
const dataset = usPlaces as unknown as PlaceDataset;

/** Up to `limit` states and cities matching what someone typed. */
export const searchPlaces = (query: string, limit?: number): Place[] =>
    searchLocations(dataset, STATES, query, limit);
