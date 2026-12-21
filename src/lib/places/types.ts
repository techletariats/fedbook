// Shared by the server (search) and the picker (client). No React or Next imports.

/** What the picker shows and submits: "Nashville, Tennessee" and its state code. */
export interface Place {
    label: string;
    /** Postal code, "TN". */
    state: string;
}

/** Shape of src/lib/places/data/us.json. */
export interface PlaceDataset {
    source: string;
    country: string;
    regions: Record<string, string>;
    /** [geonameId, name, regionCode, lat, lng, population], most populous first. */
    places: [number, string, string, number, number, number][];
}
