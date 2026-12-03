// The old app used hash routes (#/profile/<id>, #/browse). Shared links still
// arrive with them, so the home page turns them into real paths.
export function pathFromLegacyHash(hash: string): string | null {
    const m = hash.match(/^#\/(profile\/[\w-]+|browse|dashboard)\/?$/);
    if (!m) return null;
    return m[1] === 'dashboard' ? '/' : `/${m[1]}`;
}
