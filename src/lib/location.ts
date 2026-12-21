// "Nashville, TN" -> a state. Fedbook filters by state only for now; the city is read and
// ignored until there are enough profiles per city. Pure: no React or Next imports.
import { STATES, isStateCode, type StateCode } from './profile-data';

const BY_NAME = new Map<string, StateCode>(
    (Object.entries(STATES) as [StateCode, string][]).map(([code, name]) => [
        norm(name),
        code,
    ])
);

/** Lowercase, no periods, single spaces: "D.C." and "d c" alike become "dc". */
function norm(text: string): string {
    return text
        .toLowerCase()
        .replace(/\./g, '')
        .replace(/[^a-z\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function stateOf(text: string): StateCode | null {
    const key = norm(text);
    if (!key) return null;
    const byName = BY_NAME.get(key);
    if (byName) return byName;
    const code = key.replace(/ /g, '').toUpperCase();
    return key.length <= 4 && isStateCode(code) ? code : null;
}

/**
 * The state in what someone typed: a postal code ("TN") or a full name ("Tennessee"), with or
 * without a city ("Nashville, TN", "Nashville TN"), in any case. null when there's none.
 */
export function parseLocation(text: string): StateCode | null {
    const last = text.split(',').at(-1) ?? '';
    const words = last.trim().split(/\s+/).filter(Boolean);
    // The whole last part first ("New Hampshire"), then its last three, two, one words.
    for (let n = Math.min(words.length, 3); n >= 1; n--) {
        const s = stateOf(words.slice(-n).join(' '));
        if (s) return s;
    }
    return null;
}
