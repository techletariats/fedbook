// Checks a Firebase Auth ID token on the server, with no server credentials: the signature against
// Google's public keys, then the claims Firebase documents
// (https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library).
// Pure apart from the keys it's given, so it's tested with a key made in the test.

/** Google's public keys for Firebase ID tokens, as JWKs. */
export const FIREBASE_JWKS_URL =
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export interface Jwk extends JsonWebKey {
    kid: string;
}

export interface IdTokenClaims {
    sub: string;
    email?: string;
    aud: string;
    iss: string;
    exp: number;
    iat: number;
    auth_time: number;
}

const decoder = new TextDecoder();

function base64UrlBytes(part: string): Uint8Array<ArrayBuffer> {
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

const decodePart = (part: string) =>
    JSON.parse(decoder.decode(base64UrlBytes(part))) as Record<string, unknown>;

/**
 * The token's claims when it's a valid, unexpired ID token for this project; otherwise throws.
 * `unsigned` accepts the Auth emulator's unsigned tokens, and is only ever set when the server
 * itself is pointed at the emulator.
 */
export async function verifyIdToken(
    token: string,
    {
        projectId,
        keys,
        now = Date.now(),
        unsigned = false,
    }: {
        projectId: string;
        keys: () => Promise<Jwk[]>;
        now?: number;
        unsigned?: boolean;
    }
): Promise<IdTokenClaims> {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('not a JWT');
    const [headerPart, payloadPart, signaturePart] = parts;
    const header = decodePart(headerPart);
    const claims = decodePart(payloadPart) as unknown as IdTokenClaims;

    if (!(unsigned && header.alg === 'none')) {
        if (header.alg !== 'RS256') throw new Error('wrong algorithm');
        const jwk = (await keys()).find((k) => k.kid === header.kid);
        if (!jwk) throw new Error('unknown signing key');
        const key = await crypto.subtle.importKey(
            'jwk',
            jwk,
            { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
            false,
            ['verify']
        );
        const valid = await crypto.subtle.verify(
            'RSASSA-PKCS1-v1_5',
            key,
            base64UrlBytes(signaturePart),
            new TextEncoder().encode(`${headerPart}.${payloadPart}`)
        );
        if (!valid) throw new Error('bad signature');
    }

    const seconds = Math.floor(now / 1000);
    const skew = 60;
    if (claims.aud !== projectId) throw new Error('wrong audience');
    if (claims.iss !== `https://securetoken.google.com/${projectId}`)
        throw new Error('wrong issuer');
    if (typeof claims.sub !== 'string' || !claims.sub)
        throw new Error('no subject');
    if (typeof claims.exp !== 'number' || claims.exp <= seconds - skew)
        throw new Error('expired');
    if (typeof claims.iat !== 'number' || claims.iat > seconds + skew)
        throw new Error('issued in the future');
    if (
        typeof claims.auth_time !== 'number' ||
        claims.auth_time > seconds + skew
    )
        throw new Error('signed in in the future');
    return claims;
}

/** Google's current keys. Cached by Next for an hour (they rotate over days). */
export async function googleKeys(): Promise<Jwk[]> {
    const response = await fetch(FIREBASE_JWKS_URL, {
        next: { revalidate: 3600 },
    } as RequestInit);
    if (!response.ok)
        throw new Error(`Couldn't fetch Google's keys: ${response.status}`);
    return ((await response.json()) as { keys: Jwk[] }).keys;
}
