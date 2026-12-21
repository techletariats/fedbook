'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

/** Umami Cloud, the same service as Communalists (Jade, 2026-12-20). The id is public by design. */
const UMAMI_SCRIPT_URL = 'https://cloud.umami.is/script.js';
const UMAMI_WEBSITE_ID = '4a7d25f3-c841-49bf-ac5f-92918d24bc3c';

/**
 * Page views on fedbook.org only (`data-domains`: previews and localhost don't count). No
 * cookies. Searches and filters stay out (`data-exclude-search`), so what people look up isn't
 * sent, and browsers asking not to be tracked aren't (`data-do-not-track`). Not on /admin.
 */
export function Analytics() {
    const pathname = usePathname();
    if (pathname?.startsWith('/admin')) return null;
    return (
        <Script
            src={UMAMI_SCRIPT_URL}
            strategy="afterInteractive"
            data-website-id={UMAMI_WEBSITE_ID}
            data-domains="www.fedbook.org,fedbook.org"
            data-exclude-search="true"
            data-exclude-hash="true"
            data-do-not-track="true"
        />
    );
}
