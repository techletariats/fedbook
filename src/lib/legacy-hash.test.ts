import { describe, expect, it } from 'vitest';
import { pathFromLegacyHash } from './legacy-hash';

describe('pathFromLegacyHash', () => {
    it.each([
        ['#/profile/derek-chauvin', '/profile/derek-chauvin'],
        ['#/browse', '/find'],
        ['#/browse/', '/find'],
        ['#/dashboard', '/'],
        ['#/', null],
        ['', null],
        ['#main', null],
        ['#/profile/../x', null],
    ])('%s → %s', (hash, path) => expect(pathFromLegacyHash(hash)).toBe(path));
});
