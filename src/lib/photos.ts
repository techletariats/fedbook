// Where the photos live: Cloud Storage for Firebase, bucket fedbook-93c5f.firebasestorage.app
// (Jade, 2026-12-21: "Move everything over", so a photo no longer needs a pull request).
// Profiles keep the file name only (`image`, a photo's `file`); these turn it into an address.
// storage.rules lets anyone fetch an object under profiles/ and only admins upload. Uploads never
// overwrite (the rules refuse it), so every object is cached for a year.
// Node runs this file directly (the scripts), so use only erasable TypeScript.
import { firebaseConfig } from './firebase-config.ts';

/** Headshots: profiles/<file>. */
export const HEADSHOT_PREFIX = 'profiles/';
/** Photos in profiles' media: profiles/media/<file>. */
export const MEDIA_PREFIX = 'profiles/media/';
/** The placeholder for a profile with no photo. */
export const DEFAULT_PHOTO = 'default.jpg';

/** Uploads are never replaced in place, so caches may keep them for a year. */
export const PHOTO_CACHE_CONTROL = 'public, max-age=31536000, immutable';

export const PHOTO_TYPES: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
};

/** The content type for a photo's file name, or undefined when it isn't one. */
export function photoType(name: string): string | undefined {
    const ext = name.toLowerCase().split('.').pop() ?? '';
    return PHOTO_TYPES[ext];
}

type Config = Pick<typeof firebaseConfig, 'storageBucket' | 'storageOrigin'>;

/** The object's metadata address (Firebase's REST API). Readable by anyone the rules allow. */
export function storageObjectUrl(
    path: string,
    config: Config = firebaseConfig
) {
    return `${config.storageOrigin}/v0/b/${config.storageBucket}/o/${encodeURIComponent(path)}`;
}

/** The public address of an object in the bucket, like profiles/jane-doe.jpg. */
export function storageUrl(path: string, config: Config = firebaseConfig) {
    return `${storageObjectUrl(path, config)}?alt=media`;
}

export const headshotUrl = (file: string, config?: Config) =>
    storageUrl(HEADSHOT_PREFIX + file, config);

export const mediaPhotoUrl = (file: string, config?: Config) =>
    storageUrl(MEDIA_PREFIX + file, config);

export const defaultPhotoUrl = (config?: Config) =>
    headshotUrl(DEFAULT_PHOTO, config);

/**
 * A new file name for an upload: the profile's id and a random suffix, with the file's own
 * extension (jane-doe-3f9c2a1b.jpg). Random, so an upload never replaces a photo that's live and
 * a draft's photo can't be guessed. Undefined when the file isn't a JPEG, PNG or WebP.
 */
export function uploadName(
    id: string,
    original: { name: string; type: string },
    random: () => string = () =>
        Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) =>
            b.toString(16).padStart(2, '0')
        ).join('')
): string | undefined {
    const byType = Object.entries(PHOTO_TYPES).find(
        ([, type]) => type === original.type
    )?.[0];
    const ext =
        byType ??
        (photoType(original.name)
            ? original.name.toLowerCase().split('.').pop()
            : undefined);
    if (!ext) return undefined;
    const base =
        id
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'photo';
    return `${base}-${random()}.${ext}`;
}
