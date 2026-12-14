import { readFileSync } from 'node:fs';
import type { NextConfig } from 'next';

// Profiles moved from /profile/<id> to /<role>/<id> on 2026-12-02. Shared links keep working.
const { profiles } = JSON.parse(
    readFileSync(new URL('./src/data/profiles.json', import.meta.url), 'utf8')
) as { profiles: { id: string; role: string }[] };

const nextConfig: NextConfig = {
    // Shown in the footer (src/lib/build-info.ts). VERCEL_GIT_COMMIT_SHA is
    // set on Vercel builds only.
    env: {
        NEXT_PUBLIC_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA ?? '',
    },
    images: {
        // YouTube thumbnails for the play-on-click video player (src/components/lite-youtube.tsx).
        // The optimizer fetches them, so visitors' browsers never contact YouTube before playing.
        remotePatterns: [new URL('https://i.ytimg.com/vi/**')],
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
            ...profiles.map((p) => ({
                source: `/profile/${p.id}`,
                destination: `/${p.role}/${p.id}`,
                permanent: true,
            })),
        ];
    },
};

export default nextConfig;
