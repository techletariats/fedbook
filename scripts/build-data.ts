// Builds src/data/profiles.json and departments.json from the CSVs in data/. See data/README.md.
//   pnpm data          check the CSVs and write the JSON
//   pnpm data --check  fail if either JSON is out of date with the CSVs (writes nothing)
// Runs on Node's built-in TypeScript support, so keep to erasable syntax.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildDepartments } from '../src/lib/department-data.ts';
import {
    buildProfiles,
    MEDIA_DIR,
    ROLES,
    type Role,
} from '../src/lib/profile-data.ts';

const root = join(import.meta.dirname, '..');
const read = (path: string) =>
    existsSync(path) ? readFileSync(path, 'utf8') : undefined;

const roles: Partial<Record<Role, string>> = {};
for (const role of Object.keys(ROLES) as Role[]) {
    const text = read(join(root, 'data', `${role}.csv`));
    if (text !== undefined) roles[role] = text;
}

const photoTypes = ['jpg', 'jpeg', 'png', 'webp'];
const { profiles, errors: profileErrors } = buildProfiles({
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

const {
    departments,
    missing,
    errors: departmentErrors,
} = buildDepartments({
    departments: read(join(root, 'data/departments.csv')) ?? '',
    links: read(join(root, 'data/department_links.csv')) ?? '',
    // With a broken profile row, its department would look unused. Fix the profiles first.
    profileDepartments: profiles.map((p) => p.department),
});

const errors = profileErrors.length > 0 ? profileErrors : departmentErrors;
if (errors.length > 0) {
    console.error(`Fix these in data/ (nothing was written):\n`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
}

const outputs = [
    { file: 'src/data/profiles.json', data: { profiles } },
    { file: 'src/data/departments.json', data: { departments } },
].map(({ file, data }) => ({
    file,
    path: join(root, file),
    json: `${JSON.stringify(data, null, 4)}\n`,
}));

if (process.argv.includes('--check')) {
    const stale = outputs.filter((o) => read(o.path) !== o.json);
    if (stale.length > 0) {
        console.error(
            `Out of date with data/: ${stale.map((o) => o.file).join(', ')}. Run \`pnpm data\`.`
        );
        process.exit(1);
    }
    console.log(
        `The JSON is up to date (${profiles.length} profiles, ${departments.length} departments).`
    );
} else {
    for (const o of outputs) writeFileSync(o.path, o.json);
    const counts = (Object.keys(ROLES) as Role[])
        .map(
            (role) =>
                `${role} ${profiles.filter((p) => p.role === role).length}`
        )
        .join(', ');
    console.log(
        `Wrote ${profiles.length} profiles (${counts}) and ${departments.length} departments.`
    );
}

// Not an error: these departments' pages show their profiles alone until they get a row.
if (missing.length > 0) {
    console.warn(
        `\nNo row in data/departments.csv yet (optional, see data/README.md):`
    );
    for (const name of missing) console.warn(`  - ${name}`);
}
