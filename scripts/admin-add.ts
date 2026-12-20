// Makes an existing Firebase Auth user an admin of /admin: looks the user up by email and creates
// admins/<uid>. The user is created by hand in the Firebase console (email and password); there's
// no sign-up. Only this script (with the project owner's CLI login) can write admins/: the rules
// refuse every client.
//   pnpm admin:add <email> [--dry-run]
//
// Auth: the Firebase CLI login (scripts/lib/cli-auth.ts). The uid is printed; it isn't secret,
// but don't commit it. Runs on Node's TypeScript support.
import { ADMINS } from '../src/lib/firestore-profiles.ts';
import {
    commit,
    documentName,
    getDocument,
    toFields,
} from '../src/lib/firestore-rest.ts';
import { connect, parseArgs } from './lib/cli-auth.ts';

const { flags, rest } = parseArgs(process.argv.slice(2));
const email = rest[0]?.trim().toLowerCase();
if (!email || !email.includes('@')) {
    console.error('Usage: pnpm admin:add <email> [--dry-run]');
    process.exit(1);
}

const { target, options, authBase, label } = await connect();
const response = await fetch(
    `${authBase}/projects/${target.projectId}/accounts:lookup`,
    {
        method: 'POST',
        headers: {
            ...options.headers,
            'content-type': 'application/json',
            // The Auth admin API bills to a project, as the Firebase CLI does.
            'x-goog-user-project': target.projectId,
        },
        body: JSON.stringify({ email: [email] }),
    }
);
if (!response.ok) {
    console.error(
        `Looking up the user failed (${response.status}): ${(await response.text()).slice(0, 300)}`
    );
    process.exit(1);
}
const users =
    (
        (await response.json()) as {
            users?: { localId: string; email?: string }[];
        }
    ).users ?? [];
if (users.length !== 1) {
    console.error(
        `No Auth user with that email in ${label}. Create it in the Firebase console first (Authentication → Users → Add user).`
    );
    process.exit(1);
}
const uid = users[0].localId;
const existing = await getDocument(target, `${ADMINS}/${uid}`, options);
if (existing) {
    console.log(`${email} (uid ${uid}) is already an admin.`);
    process.exit(0);
}
if (flags.has('dry-run')) {
    console.log(`Dry run: would create ${ADMINS}/${uid} for ${email}.`);
    process.exit(0);
}
// Same shape as the first admin's document: { role, addedAt, addedBy }. Only its presence counts.
await commit(
    target,
    [
        {
            update: {
                name: documentName(target, `${ADMINS}/${uid}`),
                fields: toFields({
                    role: 'admin',
                    addedAt: new Date().toISOString(),
                    addedBy: 'pnpm admin:add',
                }),
            },
            currentDocument: { exists: false },
        },
    ],
    options
);
console.log(`${email} (uid ${uid}) is now an admin in ${label}.`);
