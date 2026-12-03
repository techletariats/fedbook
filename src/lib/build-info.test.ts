import { describe, expect, it } from 'vitest';
import { buildInfo, REPOSITORY_URL } from './build-info';

describe('buildInfo', () => {
    it('shortens a full hash and links it', () => {
        const sha = '565ccb4a1b2c3d4e5f60718293a4b5c6d7e8f901';
        expect(buildInfo(sha)).toEqual({
            commit: '565ccb4',
            commitUrl: `${REPOSITORY_URL}/commit/${sha}`,
        });
    });

    it.each([undefined, '', 'not-a-hash'])('is empty for %o', (sha) => {
        expect(buildInfo(sha)).toEqual({ commit: null, commitUrl: null });
    });
});
