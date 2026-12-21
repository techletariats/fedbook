// One-time (2026-12-21): copies the photos that lived in the repo (public/profiles/) to Cloud
// Storage, at the same paths under profiles/ (profiles/jane-doe.jpg, profiles/media/…), with their
// content type and a year-long cache. Then fetches every one by its public address, without a
// login, and checks the bytes. Safe to run again: a file already there with the same bytes and
// headers is skipped, and one there with other bytes is refused (a live photo would change under a
// published profile, and caches keep photos for a year) unless --replace.
//   pnpm migrate:photos --from=<folder>          dry run: what would be uploaded, and checks
//   pnpm migrate:photos --from=<folder> --yes    upload, then check
//   … --replace                                  also overwrite photos whose bytes differ
//
// <folder> is laid out like public/profiles/ was: headshots at the top, media photos in media/.
// The photos left the repo in the same change, so this also uploads an agent's new photos (from
// the scratchpad) for a draft. It defaults to public/profiles/, which no longer exists after it.
// Auth: the Firebase CLI login (scripts/lib/cli-auth.ts). Runs on Node's TypeScript support.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

import {
    HEADSHOT_PREFIX,
    PHOTO_CACHE_CONTROL,
    photoType,
    storageUrl,
} from '../src/lib/photos.ts';
import { connect, parseArgs } from './lib/cli-auth.ts';
import { bucketFor, listObjects, uploadObject } from './lib/storage.ts';

const { flags, values } = parseArgs(process.argv.slice(2));
const write = flags.has('yes');
const from = resolve(
    values.get('from') ?? join(import.meta.dirname, '..', 'public/profiles')
);
if (!existsSync(from)) {
    console.error(`${from} doesn't exist. Pass --from=<folder>.`);
    process.exit(1);
}

function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((entry) => {
        const path = join(dir, entry);
        return statSync(path).isDirectory() ? walk(path) : [path];
    });
}

const md5 = (bytes: Uint8Array) =>
    createHash('md5').update(bytes).digest('base64');

const bucket = bucketFor(await connect());
console.log(
    `${write ? 'Uploading to' : 'Dry run against'} ${bucket.label}, from ${from}.`
);

const files = walk(from)
    .map((path) => ({
        path,
        name: HEADSHOT_PREFIX + relative(from, path).split(sep).join('/'),
        contentType: photoType(path),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
const skipped = files.filter((f) => !f.contentType);
const photos = files.filter(
    (f): f is typeof f & { contentType: string } => !!f.contentType
);
for (const f of skipped) console.log(`  skip (not a photo) ${f.name}`);

const existing = await listObjects(bucket, HEADSHOT_PREFIX);
const replace = flags.has('replace');
let uploaded = 0;
let same = 0;
const pending: string[] = [];
const refusedNames: string[] = [];
for (const f of photos) {
    const bytes = readFileSync(f.path);
    const there = existing.get(f.name);
    if (
        there &&
        there.md5Hash === md5(bytes) &&
        there.contentType === f.contentType &&
        there.cacheControl === PHOTO_CACHE_CONTROL
    ) {
        same++;
        continue;
    }
    const why = there ? 'replace' : 'new';
    if (there && there.md5Hash !== md5(bytes) && !replace) {
        console.error(
            `  refused ${f.name}: a different photo has that name. Rename yours, or pass --replace.`
        );
        refusedNames.push(f.name);
        continue;
    }
    if (!write) {
        console.log(`  would upload (${why}) ${f.name}`);
        pending.push(f.name);
        continue;
    }
    await uploadObject(
        bucket,
        {
            name: f.name,
            contentType: f.contentType,
            cacheControl: PHOTO_CACHE_CONTROL,
        },
        bytes
    );
    console.log(`  uploaded (${why}) ${f.name}`);
    uploaded++;
}

// Every photo by its public address, as a visitor's browser would fetch it.
const config = {
    storageBucket: bucket.name,
    storageOrigin: process.env.FIREBASE_STORAGE_EMULATOR_HOST
        ? `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}`
        : 'https://firebasestorage.googleapis.com',
};
const problems: string[] = [];
let verified = 0;
for (const f of photos) {
    if (pending.includes(f.name) || refusedNames.includes(f.name)) continue;
    const response = await fetch(storageUrl(f.name, config));
    const body = new Uint8Array(await response.arrayBuffer());
    if (!response.ok) problems.push(`${f.name}: ${response.status}`);
    else if (md5(body) !== md5(readFileSync(f.path)))
        problems.push(`${f.name}: the bytes differ`);
    else if (response.headers.get('content-type') !== f.contentType)
        problems.push(
            `${f.name}: served as ${response.headers.get('content-type')}`
        );
    else if (response.headers.get('cache-control') !== PHOTO_CACHE_CONTROL)
        problems.push(
            `${f.name}: cache-control ${response.headers.get('cache-control')}`
        );
    else verified++;
}

console.log(
    `${photos.length} photos: ${same} already there, ${write ? `${uploaded} uploaded` : `${pending.length} to upload`}, ${skipped.length} other files skipped.`
);
console.log(`${verified} fetched by their public address and matched.`);
for (const p of problems) console.error(`  - ${p}`);
if (!write && pending.length) console.log('Run again with --yes to upload.');
if (problems.length || refusedNames.length) process.exit(1);
