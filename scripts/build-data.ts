// Builds src/data/profiles.json from the CSVs in data/. See data/README.md.
//   pnpm data          check the CSVs and write the JSON
//   pnpm data --check  fail if the JSON is out of date with the CSVs (writes nothing)
// Runs on Node's built-in TypeScript support, so keep to erasable syntax.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
    buildProfiles,
    MEDIA_DIR,
    ROLES,
    type Role,
} from '../src/lib/profile-data.ts';

const root = join(import.meta.dirname, '..');
const out = join(root, 'src/data/profiles.json');
const read = (path: string) =>
    existsSync(path) ? readFileSync(path, 'utf8') : undefined;

const roles: Partial<Record<Role, string>> = {};
for (const role of Object.keys(ROLES) as Role[]) {
    const text = read(join(root, 'data', `${role}.csv`));
    if (text !== undefined) roles[role] = text;
}

const photoTypes = ['jpg', 'jpeg', 'png', 'webp'];
const { profiles, errors } = buildProfiles({
    roles,
    sources: read(join(root, 'data/sources.csv')) ?? '',
    events: read(join(root, 'data/events.csv')) ?? '',
    media: read(join(root, 'data/media.csv')),
    mediaFileSize: (file) => {
        const path = join(root, MEDIA_DIR, file);
        return existsSync(path) ? statSync(path).size : undefined;
    },
    imageFor: (id) => {
        const ext = photoTypes.find((e) =>
            existsSync(join(root, 'public/profiles', `${id}.${e}`))
        );
        return ext ? `${id}.${ext}` : '';
    },
});

if (errors.length > 0) {
    console.error(`Fix these in data/ (nothing was written):\n`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
}

const json = `${JSON.stringify({ profiles }, null, 4)}\n`;

if (process.argv.includes('--check')) {
    if (read(out) !== json) {
        console.error(
            'src/data/profiles.json is out of date with data/. Run `pnpm data`.'
        );
        process.exit(1);
    }
    console.log(`profiles.json is up to date (${profiles.length} profiles).`);
} else {
    writeFileSync(out, json);
    const counts = (Object.keys(ROLES) as Role[])
        .map(
            (role) =>
                `${role} ${profiles.filter((p) => p.role === role).length}`
        )
        .join(', ');
    console.log(`Wrote ${profiles.length} profiles (${counts}).`);
}
