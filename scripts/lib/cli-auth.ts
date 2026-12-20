// How the scripts reach Firestore and Auth: as the Google account logged in to the Firebase CLI
// (`firebase login`), which needs access to the project. The CLI's stored refresh token is swapped
// for a short-lived access token, in memory only. No service account key. Never print, log or save
// the token. With FIRESTORE_EMULATOR_HOST (and FIREBASE_AUTH_EMULATOR_HOST) set, they talk to the
// local emulators instead, as the emulator's all-powerful "owner".
// Runs on Node's built-in TypeScript support, so keep to erasable syntax.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { firebaseConfig } from '../../src/lib/firebase-config.ts';
import type {
    FirestoreTarget,
    RequestOptions,
} from '../../src/lib/firestore-rest.ts';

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
    const refreshToken = existsSync(store)
        ? (
              JSON.parse(readFileSync(store, 'utf8')) as {
                  tokens?: { refresh_token?: string };
              }
          ).tokens?.refresh_token
        : undefined;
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

export interface Connection {
    target: FirestoreTarget;
    /** Options for Firestore REST calls with the CLI login. */
    options: RequestOptions;
    /** Identity Toolkit (Auth) base URL, ending in /v1. */
    authBase: string;
    /** "production fedbook-93c5f" or "the emulator at …", for messages. */
    label: string;
}

export async function connect(): Promise<Connection> {
    const firestoreEmulator = process.env.FIRESTORE_EMULATOR_HOST;
    const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
    const target: FirestoreTarget = {
        projectId: process.env.FIREBASE_PROJECT ?? firebaseConfig.projectId,
        databaseId: firebaseConfig.databaseId,
        ...(firestoreEmulator ? { origin: `http://${firestoreEmulator}` } : {}),
    };
    const token = firestoreEmulator ? 'owner' : await accessToken();
    return {
        target,
        options: {
            headers: { authorization: `Bearer ${token}` },
            timeoutMs: 30000,
        },
        authBase: authEmulator
            ? `http://${authEmulator}/identitytoolkit.googleapis.com/v1`
            : 'https://identitytoolkit.googleapis.com/v1',
        label: firestoreEmulator
            ? `the emulator at ${firestoreEmulator} (${target.projectId})`
            : `production ${target.projectId}`,
    };
}

/** --flag style arguments and the rest. */
export function parseArgs(argv: string[]): {
    flags: Set<string>;
    values: Map<string, string>;
    rest: string[];
} {
    const flags = new Set<string>();
    const values = new Map<string, string>();
    const rest: string[] = [];
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        const m = a.match(/^--([\w-]+)=(.*)$/);
        if (m) values.set(m[1], m[2]);
        else if (a.startsWith('--')) flags.add(a.slice(2));
        else rest.push(a);
    }
    return { flags, values, rest };
}
