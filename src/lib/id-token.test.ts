import { beforeAll, describe, expect, it } from 'vitest';

import { verifyIdToken, type Jwk } from './id-token';

const PROJECT = 'demo-project';
const NOW = Date.UTC(2026, 11, 20, 12);
const seconds = Math.floor(NOW / 1000);

const b64 = (bytes: Uint8Array) =>
    btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
const part = (o: object) => b64(new TextEncoder().encode(JSON.stringify(o)));

let keys: Jwk[];
let privateKey: CryptoKey;

beforeAll(async () => {
    const pair = await crypto.subtle.generateKey(
        {
            name: 'RSASSA-PKCS1-v1_5',
            modulusLength: 2048,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: 'SHA-256',
        },
        true,
        ['sign', 'verify']
    );
    privateKey = pair.privateKey;
    keys = [
        {
            ...(await crypto.subtle.exportKey('jwk', pair.publicKey)),
            kid: 'k1',
        },
    ];
});

const claims = (over: object = {}) => ({
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    sub: 'uid-1',
    iat: seconds - 60,
    exp: seconds + 3000,
    auth_time: seconds - 60,
    ...over,
});

async function sign(
    payload: object,
    header: object = { alg: 'RS256', kid: 'k1' }
) {
    const data = `${part(header)}.${part(payload)}`;
    const signature = await crypto.subtle.sign(
        'RSASSA-PKCS1-v1_5',
        privateKey,
        new TextEncoder().encode(data)
    );
    return `${data}.${b64(new Uint8Array(signature))}`;
}

const verify = (token: string, unsigned = false) =>
    verifyIdToken(token, {
        projectId: PROJECT,
        keys: async () => keys,
        now: NOW,
        unsigned,
    });

describe('verifyIdToken', () => {
    it('accepts a token signed by Google’s key for this project', async () => {
        expect((await verify(await sign(claims()))).sub).toBe('uid-1');
    });

    it('refuses a token for another project, expired or with an unknown key', async () => {
        await expect(
            verify(await sign(claims({ aud: 'other' })))
        ).rejects.toThrow(/audience/);
        await expect(
            verify(
                await sign(
                    claims({ iss: 'https://securetoken.google.com/other' })
                )
            )
        ).rejects.toThrow(/issuer/);
        await expect(
            verify(await sign(claims({ exp: seconds - 3600 })))
        ).rejects.toThrow(/expired/);
        await expect(
            verify(await sign(claims(), { alg: 'RS256', kid: 'nope' }))
        ).rejects.toThrow(/unknown signing key/);
    });

    it('refuses a token whose claims were changed after signing', async () => {
        const [h, , s] = (await sign(claims())).split('.');
        await expect(
            verify(`${h}.${part(claims({ sub: 'someone-else' }))}.${s}`)
        ).rejects.toThrow(/signature/);
    });

    it('accepts unsigned tokens only when pointed at the Auth emulator', async () => {
        const token = `${part({ alg: 'none' })}.${part(claims())}.`;
        await expect(verify(token)).rejects.toThrow(/algorithm/);
        expect((await verify(token, true)).sub).toBe('uid-1');
    });
});
