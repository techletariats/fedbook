'use client';

import { useEffect } from 'react';

import { pathFromLegacyHash } from '@/lib/legacy-hash';

/**
 * Sends old links (fedbook.vercel.app/#/profile/<id>) to their new address. A full page load,
 * not a client-side navigation, so the server's /profile/<id> → /<role>/<id> redirect applies.
 */
export function LegacyHashRedirect() {
    useEffect(() => {
        const path = pathFromLegacyHash(window.location.hash);
        if (path) window.location.replace(path);
    }, []);
    return null;
}
