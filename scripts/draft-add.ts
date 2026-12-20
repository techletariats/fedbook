// Adds a profile to Firestore as a draft, for Jade to review and publish in /admin.
//   pnpm draft:add <file.json> [more.json…]   check each file, then write it
//   pnpm draft:add <file.json> --dry-run      only check and show what would happen
//   pnpm draft:add <file.json> --force        also reopen a profile that was rejected
//
// The file is a profile (the shape of ProfileRecord in src/lib/profile-data.ts), or
// { "profile": {...}, "department": {...} } to add its department as a draft too. Keep these files
// out of the repo (drafts/ is gitignored). The same checks as the admin editor run first:
// every claim needs its link, and photos need their file in public/profiles/media/ in this
// checkout.
//   - A new id becomes a draft. Nobody but admins sees it.
//   - An id that's still a draft is replaced.
//   - An id that's published isn't touched: the file's version waits at revisions/<id>, and Jade
//     approves or discards it from the profile's admin page.
//
// Auth: the Firebase CLI login (scripts/lib/cli-auth.ts). Runs on Node's TypeScript support.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { departmentId } from '../src/lib/department-data.ts';
import { planDraft, readDraftFile } from '../src/lib/drafts.ts';
import {
    DEPARTMENTS,
    PROFILES,
    REVISIONS,
    documentToProfile,
} from '../src/lib/firestore-profiles.ts';
import {
    commit,
    documentId,
    fromFields,
    getDocument,
    listDocuments,
} from '../src/lib/firestore-rest.ts';
import { MEDIA_DIR } from '../src/lib/profile-data.ts';
import type { Meta } from '../src/lib/publication.ts';
import { connect, parseArgs } from './lib/cli-auth.ts';

const root = join(import.meta.dirname, '..');
const { flags, rest: files } = parseArgs(process.argv.slice(2));
const dryRun = flags.has('dry-run');
if (files.length === 0) {
    console.error('Usage: pnpm draft:add <file.json> [--dry-run] [--force]');
    process.exit(1);
}

const { target, options, label } = await connect();
console.log(`${dryRun ? 'Dry run against' : 'Writing to'} ${label}.`);

// A draft is only hidden once the new rules are live (they refuse the public an unfiltered list,
// which the code before this flow made). Before that, a draft would be public. Check first.
async function draftsAreHidden(): Promise<boolean> {
    try {
        await listDocuments(target, PROFILES, { pageSize: 1, mask: ['id'] });
        return false;
    } catch (e) {
        return (e as { status?: number }).status === 403;
    }
}
if (!(await draftsAreHidden())) {
    const message = `The public can still list every profile in ${label}, so a draft would be public. Run the PR's runbook first (migration, deploy, then the rules).`;
    if (!dryRun) {
        console.error(message);
        process.exit(1);
    }
    console.warn(`Warning: ${message}`);
}

let failed = false;
for (const file of files) {
    console.log(`\n${file}`);
    const input = readDraftFile(
        JSON.parse(readFileSync(resolve(file), 'utf8'))
    );
    const id =
        typeof input.profile === 'object' && input.profile !== null
            ? String((input.profile as { id?: unknown }).id ?? '')
            : '';

    const [stored, revision, all] = await Promise.all([
        id ? getDocument(target, `${PROFILES}/${id}`, options) : null,
        id ? getDocument(target, `${REVISIONS}/${id}`, options) : null,
        listDocuments(target, PROFILES, {
            ...options,
            mask: ['department', 'publishStatus', 'order'],
        }),
    ]);
    const department = (input.profile as { department?: unknown } | null)
        ?.department;
    const deptDoc =
        typeof department === 'string' && departmentId(department)
            ? await getDocument(
                  target,
                  `${DEPARTMENTS}/${departmentId(department)}`,
                  options
              )
            : null;

    const plan = planDraft(
        input,
        {
            profile: stored ? documentToProfile(stored) : null,
            revisionCreatedAt: revision
                ? String(fromFields(revision.fields ?? {}).createdAt ?? '')
                : undefined,
            departmentExists: deptDoc !== null,
            others: all.map((d) => {
                const f = fromFields(d.fields ?? {});
                return {
                    id: documentId(d),
                    department: String(f.department ?? ''),
                    meta: f as Partial<Meta>,
                };
            }),
        },
        {
            target,
            now: new Date().toISOString(),
            force: flags.has('force'),
            validate: {
                mediaFileSize: (name) => {
                    const path = join(root, MEDIA_DIR, name);
                    return existsSync(path) ? statSync(path).size : undefined;
                },
            },
        }
    );

    if (plan.errors.length > 0) {
        failed = true;
        console.error(`Not written. Fix these:`);
        for (const e of plan.errors) console.error(`  - ${e}`);
        continue;
    }
    for (const n of plan.notes) console.log(n);
    const p = plan.profile;
    if (p?.image && !existsSync(join(root, 'public/profiles', p.image)))
        console.warn(
            `Note: public/profiles/${p.image} isn't in this checkout. Merge it (in a pull request) before Jade publishes, or the default picture shows.`
        );
    if (plan.writes.length === 0) continue;
    if (dryRun) {
        console.log(`Dry run: would make ${plan.writes.length} write(s).`);
        continue;
    }
    await commit(target, plan.writes, options);
    console.log(
        `Done. Review it at https://www.fedbook.org/admin/profiles/${p?.id}`
    );
}
process.exit(failed ? 1 : 0);
