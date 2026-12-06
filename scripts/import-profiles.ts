// Copies every profile in src/data/profiles.json to Firestore, at profiles/<id>. Safe to run
// again: each run replaces the documents with the file's profiles, so Firestore ends up matching
// the file. The file (built from data/*.csv by `pnpm data`) stays the backup.
//   pnpm import:profiles            write, then read everything back and compare
//   pnpm import:profiles --dry-run  only show what would be written
//   pnpm import:profiles --prune    also delete documents whose id isn't in the file
//
// Auth: the Google account logged in to the Firebase CLI (`firebase login`), which needs write
// access to the project. The script swaps the CLI's stored refresh token for a short-lived access
// token, in memory only. No service account key. Never print, log or save the token.
// Runs on Node's built-in TypeScript support, so keep to erasable syntax.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import {
    PROFILES_COLLECTION,
    firebaseConfig,
} from '../src/lib/firebase-config.ts';
import {
    documentName,
    documentsToProfiles,
    documentsUrl,
    listDocuments,
    profileToFields,
} from '../src/lib/firestore-profiles.ts';
import type { ProfileRecord } from '../src/lib/profile-data.ts';

const root = join(import.meta.dirname, '..');
const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const prune = args.has('--prune');
const target = { ...firebaseConfig, apiKey: '' };

const { profiles } = JSON.parse(
    readFileSync(join(root, 'src/data/profiles.json'), 'utf8')
) as { profiles: ProfileRecord[] };
console.log(
    `${profiles.length} profiles in src/data/profiles.json → ${target.projectId} ${target.databaseId}/${PROFILES_COLLECTION}`
);
const ids = new Set(profiles.map((p) => p.id));
if (ids.size !== profiles.length) throw new Error('Duplicate profile ids');

/** The Firebase CLI's public OAuth client, read from the installed firebase-tools. */
function firebaseCliClient(): { clientId: string; clientSecret: string } {
    const dirs = [
        process.env.FIREBASE_TOOLS_DIR,
        join(homedir(), '.local/firebase-tools/node_modules/firebase-tools'),
    ].filter((d): d is string => !!d);
    const dir = dirs.find((d) => existsSync(join(d, 'lib/api.js')));
    if (!dir)
        throw new Error(
            'firebase-tools not found. Set FIREBASE_TOOLS_DIR to its package folder.'
        );
    const api = createRequire(import.meta.url)(join(dir, 'lib/api.js')) as {
        clientId: () => string;
        clientSecret: () => string;
    };
    return { clientId: api.clientId(), clientSecret: api.clientSecret() };
}

/** A short-lived access token for the account logged in to the Firebase CLI. */
async function accessToken(): Promise<string> {
    const store = join(homedir(), '.config/configstore/firebase-tools.json');
    const refreshToken = (
        JSON.parse(readFileSync(store, 'utf8')) as {
            tokens?: { refresh_token?: string };
        }
    ).tokens?.refresh_token;
    if (!refreshToken)
        throw new Error(
            'Not logged in to the Firebase CLI. Run `firebase login`.'
        );
    const { clientId, clientSecret } = firebaseCliClient();
    const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: refreshToken,
            client_id: clientId,
            client_secret: clientSecret,
        }),
    });
    // The body may hold the token, so only the status is reported.
    if (!response.ok)
        throw new Error(
            `Token exchange failed (${response.status}). Run \`firebase login --reauth\`.`
        );
    const { access_token } = (await response.json()) as {
        access_token?: string;
    };
    if (!access_token) throw new Error('Token exchange returned no token.');
    return access_token;
}

type Write =
    | { update: { name: string; fields: ReturnType<typeof profileToFields> } }
    | { delete: string };

async function commit(writes: Write[], token: string) {
    // A commit takes at most 500 writes, applied together.
    for (let i = 0; i < writes.length; i += 500) {
        const response = await fetch(`${documentsUrl(target)}:commit`, {
            method: 'POST',
            headers: {
                authorization: `Bearer ${token}`,
                'content-type': 'application/json',
            },
            body: JSON.stringify({ writes: writes.slice(i, i + 500) }),
        });
        if (!response.ok)
            throw new Error(
                `Commit failed (${response.status}): ${(await response.text()).slice(0, 500)}`
            );
    }
}

const token = await accessToken();
const auth = { headers: { authorization: `Bearer ${token}` } };
const existing = await listDocuments(target, PROFILES_COLLECTION, auth);
const stale = existing
    .map((d) => d.name.split('/').pop() ?? '')
    .filter((id) => !ids.has(id));
console.log(
    `Firestore has ${existing.length} profile documents now; ${stale.length} not in the file${stale.length ? `: ${stale.join(', ')}` : ''}.`
);

// `update` without a mask replaces the whole document, so removed fields don't linger.
const writes: Write[] = profiles.map((p, order) => ({
    update: {
        name: documentName(target, `${PROFILES_COLLECTION}/${p.id}`),
        fields: profileToFields(p, order),
    },
}));
if (prune)
    for (const id of stale)
        writes.push({
            delete: documentName(target, `${PROFILES_COLLECTION}/${id}`),
        });

if (dryRun) {
    console.log(
        `Dry run: would write ${profiles.length} profiles${prune ? ` and delete ${stale.length}` : ''}.`
    );
    process.exit(0);
}

await commit(writes, token);
console.log(
    `Wrote ${profiles.length} profiles${prune ? `, deleted ${stale.length}` : ''}.`
);

// Read back the way the site does: without logging in, through the public-read rule.
const stored = documentsToProfiles(
    await listDocuments(firebaseConfig, PROFILES_COLLECTION)
);
const byId = new Map(stored.map((p) => [p.id, p]));
const mismatched = profiles.filter(
    (p) => !isDeepStrictEqual(byId.get(p.id), p)
);
const extra = prune ? stored.length - profiles.length : 0;
if (mismatched.length > 0 || extra !== 0) {
    console.error(
        `Check failed: ${mismatched.length} differ (${mismatched.map((p) => p.id).join(', ')}); Firestore has ${stored.length}.`
    );
    process.exit(1);
}
console.log(
    `Checked: Firestore has ${stored.length} profiles, and all ${profiles.length} from the file match field by field.`
);
