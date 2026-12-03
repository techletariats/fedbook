import { describe, expect, it } from 'vitest';
import { pathFromLegacyHash } from './legacy-hash';

describe('pathFromLegacyHash', () => {
    it.each([
        ['#/profile/derek-chauvin', '/profile/derek-chauvin'],
        ['#/browse', '/browse'],
        ['#/browse/', '/browse'],
        ['#/dashboard', '/'],
        ['#/', null],
        ['', null],
        ['#main', null],
        ['#/profile/../x', null],
    ])('%s → %s', (hash, path) => expect(pathFromLegacyHash(hash)).toBe(path));
});
