// One-time move to Firestore as the only source, with the draft → published flow
// (src/lib/migration.ts says exactly what it writes). Safe to run again.
//   pnpm migrate:firestore --dry-run   back up, then only show what would change
//   pnpm migrate:firestore             back up, then write
//   --ref=<git ref>                    where to read the last profiles.json / CSVs from
//
// First it saves a backup outside the repo, in ~/fedbook-backups/<time>/: every Firestore profile
// and department document as it was, plus src/data/*.json and data/*.csv from the last commit
// that had them (they were removed from the repo with this change).
//
// Auth: the Firebase CLI login (scripts/lib/cli-auth.ts). Runs on Node's TypeScript support.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import type { DepartmentRecord } from '../src/lib/department-data.ts';
import { DEPARTMENTS, PROFILES } from '../src/lib/firestore-profiles.ts';
import {
    commit,
    documentId,
    fromFields,
    listDocuments,
} from '../src/lib/firestore-rest.ts';
import { planMigration } from '../src/lib/migration.ts';
import type { ProfileRecord } from '../src/lib/profile-data.ts';
import { connect, parseArgs } from './lib/cli-auth.ts';

const root = join(import.meta.dirname, '..');
const { flags, values } = parseArgs(process.argv.slice(2));
const dryRun = flags.has('dry-run');

const git = (...args: string[]) =>
    execFileSync('git', args, {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
    });

/** The newest commit (from origin/master) that still has src/data/profiles.json. */
function sourceRef(): string {
    if (values.has('ref')) return values.get('ref') as string;
    try {
        git('fetch', '--quiet', 'origin', 'master');
    } catch {
        console.warn('Couldn’t fetch origin/master; using the local copy.');
    }
    const start = 'origin/master';
    const has = (ref: string) => {
        try {
            git('cat-file', '-e', `${ref}:src/data/profiles.json`);
            return true;
        } catch {
            return false;
        }
    };
    if (has(start)) return git('rev-parse', start).trim();
    const removedIn = git(
        'rev-list',
        '-1',
        start,
        '--',
        'src/data/profiles.json'
    ).trim();
    const before = git('rev-parse', `${removedIn}^1`).trim();
    if (!has(before))
        throw new Error(
            'Couldn’t find a commit with src/data/profiles.json. Pass --ref=<commit>.'
        );
    return before;
}

const ref = sourceRef();
const show = (path: string) => git('show', `${ref}:${path}`);
const bundledProfiles = (
    JSON.parse(show('src/data/profiles.json')) as { profiles: ProfileRecord[] }
).profiles;
const bundledDepartments = (
    JSON.parse(show('src/data/departments.json')) as {
        departments: DepartmentRecord[];
    }
).departments;

const { target, options, label } = await connect();
console.log(
    `${dryRun ? 'Dry run against' : 'Migrating'} ${label}, with profiles.json from ${ref.slice(0, 7)} (${bundledProfiles.length} profiles, ${bundledDepartments.length} departments).`
);

const [profileDocs, departmentDocs] = await Promise.all([
    listDocuments(target, PROFILES, options),
    listDocuments(target, DEPARTMENTS, options),
]);

// The backup, before anything is written.
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dir = join(homedir(), 'fedbook-backups', stamp);
mkdirSync(join(dir, 'data'), { recursive: true });
const plain = (docs: typeof profileDocs) =>
    docs.map((d) => ({
        id: documentId(d),
        updateTime: d.updateTime,
        ...fromFields(d.fields ?? {}),
    }));
writeFileSync(
    join(dir, 'firestore-profiles.json'),
    JSON.stringify(plain(profileDocs), null, 2)
);
writeFileSync(
    join(dir, 'firestore-departments.json'),
    JSON.stringify(plain(departmentDocs), null, 2)
);
writeFileSync(join(dir, 'profiles.json'), show('src/data/profiles.json'));
writeFileSync(join(dir, 'departments.json'), show('src/data/departments.json'));
for (const file of git('ls-tree', '--name-only', ref, 'data/')
    .split('\n')
    .filter((f) => f.endsWith('.csv')))
    writeFileSync(join(dir, file), show(file));
writeFileSync(
    join(dir, 'SOURCE.txt'),
    `Firestore: ${label}\nGit: ${ref}\nTaken: ${new Date().toISOString()}\n`
);
console.log(`Backup saved to ${dir}`);

const plan = planMigration({
    target,
    now: new Date().toISOString(),
    profileDocs,
    departmentDocs,
    bundledProfiles,
    bundledDepartments,
});
const list = (ids: string[]) => (ids.length ? `: ${ids.join(', ')}` : '');
console.log(`Profiles in Firestore: ${profileDocs.length}`);
console.log(`  mark published: ${plan.marked.length}`);
console.log(`  already migrated: ${plan.alreadyMigrated.length}`);
console.log(
    `  add from profiles.json (live on the old site, missing in Firestore): ${plan.addedProfiles.length}${list(plan.addedProfiles)}`
);
console.log(
    `  differ from profiles.json (Firestore kept): ${plan.differing.length}${list(plan.differing)}`
);
console.log(
    `Departments: add ${plan.addedDepartments.length}, already there ${plan.existingDepartments.length}`
);

if (dryRun) {
    console.log(
        `Dry run: would make ${plan.writes.length} write(s). Nothing was written.`
    );
    process.exit(0);
}
if (plan.writes.length === 0) {
    console.log('Nothing to do: already migrated.');
    process.exit(0);
}
await commit(target, plan.writes, options);
console.log(`Wrote ${plan.writes.length} change(s).`);

// Check: read back like the new site does.
const after = await listDocuments(target, PROFILES, options);
const unmigrated = after
    .filter((d) => !d.fields?.publishStatus)
    .map(documentId);
if (unmigrated.length > 0) {
    console.error(
        `Check failed: still without publishStatus: ${unmigrated.join(', ')}`
    );
    process.exit(1);
}
console.log(`Checked: all ${after.length} profiles have publishStatus.`);
