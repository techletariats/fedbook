import type { NextConfig } from 'next';

import {
    HEADSHOT_PREFIX,
    MEDIA_PREFIX,
    storageObjectUrl,
    storageUrl,
} from './src/lib/photos';

// Where the photos are (src/lib/photos.ts): Firebase Storage's public address for the bucket.
const storage = new URL(storageUrl('x'));
const storageObjects = `${storage.pathname.slice(0, -1)}**`;

const nextConfig: NextConfig = {
    // Shown in the footer (src/lib/build-info.ts). VERCEL_GIT_COMMIT_SHA is
    // set on Vercel builds only.
    env: {
        NEXT_PUBLIC_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA ?? '',
    },
    images: {
        // YouTube thumbnails for the play-on-click video player (src/components/lite-youtube.tsx).
        // The optimizer fetches them, so visitors' browsers never contact YouTube before playing.
        remotePatterns: [
            new URL('https://i.ytimg.com/vi/**'),
            // The photos, in Cloud Storage (2026-12-21). Only this bucket, only ?alt=media.
            {
                protocol: storage.protocol.slice(0, -1) as 'http' | 'https',
                hostname: storage.hostname,
                port: storage.port,
                pathname: storageObjects,
                search: '?alt=media',
            },
        ],
    },
    redirects() {
        return [
            // /browse became /find on 2026-12-05. The query (?q=&role=…) carries over.
            { source: '/browse', destination: '/find', permanent: true },
            // Its criminal term had its own page for an hour on 2026-12-14.
            {
                source: '/departments/new-york-state-supreme-court-new-york-county-criminal-term',
                destination:
                    '/departments/new-york-state-supreme-court-new-york-county',
                permanent: true,
            },
            // /profile/<id> → /<role>/<id> is src/app/profile/[id]/page.tsx, from Firestore.
            // The photos left public/profiles/ for Cloud Storage on 2026-12-21: old links follow.
            {
                source: '/profiles/media/:file',
                // The prefix is encoded (profiles%2Fmedia%2F); :file is filled in by Next.
                destination: `${storageObjectUrl(MEDIA_PREFIX)}:file?alt=media`,
                permanent: true,
            },
            {
                source: '/profiles/:file',
                destination: `${storageObjectUrl(HEADSHOT_PREFIX)}:file?alt=media`,
                permanent: true,
            },
        ];
    },
};

export default nextConfig;
