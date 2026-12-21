import { describe, expect, it } from 'vitest';

import { parseLocation } from './location';

describe('parseLocation', () => {
    it.each([
        ['TN', 'TN'],
        ['tn', 'TN'],
        ['Tennessee', 'TN'],
        ['TENNESSEE', 'TN'],
        ['Nashville, TN', 'TN'],
        ['Nashville,tn', 'TN'],
        ['  Nashville ,  Tennessee  ', 'TN'],
        ['Nashville TN', 'TN'],
        ['New Hampshire', 'NH'],
        ['Concord, new hampshire', 'NH'],
        ['Washington, D.C.', 'DC'],
        ['Washington, District of Columbia', 'DC'],
        ['Kansas City, MO', 'MO'],
        ['Kansas City, Kansas', 'KS'],
        ['Mayagüez, PR', 'PR'],
    ])('reads the state in %j', (text, state) => {
        expect(parseLocation(text)).toBe(state);
    });

    it.each(['', '   ', 'Nashville', 'Nashville,', 'Atlantis, ZZ', '123', ','])(
        'finds no state in %j',
        (text) => {
            expect(parseLocation(text)).toBeNull();
        }
    );
});
