// One-time move from `title` + `status` to `position`, `employment` and `caseStatus`, with
// proposed `harm` and `kind` on conduct events for the Record score (2026-12-20).
// src/lib/field-migration.ts says exactly what it writes. Safe to run again.
//   pnpm migrate:fields --dry-run   back up, then only show what would change (reads only)
//   pnpm migrate:fields             back up, show the plan, ask, then write
//   --yes                           don't ask (for non-interactive runs)
//
// First it saves a backup outside the repo, in ~/fedbook-backups/<time>-fields/: every profile
// and revision document as it was. The plan, a table with one row per person (old title and status,
// new position, employment, case status, Record score, anything to review), is written there too,
// as field-migration.md. Profiles it can't map with confidence are left alone and listed.
//
// Auth: the Firebase CLI login (scripts/lib/cli-auth.ts). Runs on Node's TypeScript support.
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

import { PROFILES, REVISIONS } from '../src/lib/firestore-profiles.ts';
import {
    commit,
    documentId,
    fromFields,
    listDocuments,
} from '../src/lib/firestore-rest.ts';
import {
    planFieldMigration,
    planMarkdown,
} from '../src/lib/field-migration.ts';
import { connect, parseArgs } from './lib/cli-auth.ts';

const { flags } = parseArgs(process.argv.slice(2));
const dryRun = flags.has('dry-run');

const { target, options, label } = await connect();
console.log(`${dryRun ? 'Dry run against' : 'Migrating'} ${label}.`);

const [profileDocs, revisionDocs] = await Promise.all([
    listDocuments(target, PROFILES, options),
    listDocuments(target, REVISIONS, options),
]);

// The backup, before anything else.
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dir = join(homedir(), 'fedbook-backups', `${stamp}-fields`);
mkdirSync(dir, { recursive: true });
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
    join(dir, 'firestore-revisions.json'),
    JSON.stringify(plain(revisionDocs), null, 2)
);
writeFileSync(
    join(dir, 'SOURCE.txt'),
    `Firestore: ${label}\nTaken: ${new Date().toISOString()}\nFor: pnpm migrate:fields${dryRun ? ' --dry-run' : ''}\n`
);
console.log(`Backup saved to ${dir}`);

const plan = planFieldMigration(target, profileDocs, revisionDocs);
const report = join(dir, 'field-migration.md');
writeFileSync(
    report,
    planMarkdown(plan, label, new Date().toISOString()).replace(
        'Nothing was written.',
        dryRun ? 'Nothing was written.' : 'The plan before writing.'
    )
);

const rows = plan.rows;
const blocked = rows.filter((r) => r.blocking.length > 0);
const review = rows.filter(
    (r) => r.blocking.length === 0 && r.review.length > 0
);
console.log(`Documents: ${rows.length} (${revisionDocs.length} revisions)`);
console.log(`  to write: ${plan.writes.length}`);
console.log(`  already migrated: ${rows.filter((r) => r.done).length}`);
console.log(
    `  not written, fix by hand first: ${blocked.length}${blocked.length ? `: ${blocked.map((r) => r.id).join(', ')}` : ''}`
);
console.log(`  written, worth a look: ${review.length}`);
console.log(
    `  events with a proposed harm and kind: ${rows.reduce((n, r) => n + r.proposals.length, 0)}`
);
console.log(`Plan, one row per person: ${report}`);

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
if (!flags.has('yes')) {
    if (!process.stdin.isTTY) {
        console.error('Not a terminal: run again with --yes to write.');
        process.exit(1);
    }
    const rl = createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    const answer = await rl.question(
        `Write ${plan.writes.length} change(s) to ${label}? Type yes: `
    );
    rl.close();
    if (answer.trim().toLowerCase() !== 'yes') {
        console.log('Stopped. Nothing was written.');
        process.exit(1);
    }
}
// Firestore commits at most 500 writes at once.
for (let i = 0; i < plan.writes.length; i += 400)
    await commit(target, plan.writes.slice(i, i + 400), options);
console.log(`Wrote ${plan.writes.length} change(s).`);

// Check: read back. Every written profile has a position and no title or status left.
const after = await listDocuments(target, PROFILES, options);
const left = after
    .filter((d) => d.fields?.title || d.fields?.status)
    .map(documentId);
const expected = new Set(blocked.map((r) => r.id));
const unexpected = left.filter((id) => !expected.has(id));
if (unexpected.length > 0) {
    console.error(
        `Check failed: still with title or status: ${unexpected.join(', ')}`
    );
    process.exit(1);
}
console.log(
    `Checked: ${after.length - left.length} of ${after.length} profiles migrated${left.length ? `; left for a fix by hand: ${left.join(', ')}` : ''}.`
);
