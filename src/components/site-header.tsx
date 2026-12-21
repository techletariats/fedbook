import Image from 'next/image';
import Link from 'next/link';

import logo from '@/app/icon.png';
import { SITE_NAME } from '@/lib/site';

/** Top bar on every page: the logo and name, linking home. Find lives on the homepage search, and Suggest a profile is hidden until its form works (Jade, 2026-12-20). */
export function SiteHeader() {
    return (
        <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
            <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
                <Link
                    href="/"
                    className="flex shrink-0 items-center gap-2 rounded-md font-heading text-lg font-semibold tracking-tight focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                    {/* The badge logo, as on Techletariats (Jade, 2026-12-20). */}
                    <Image
                        src={logo}
                        alt=""
                        width={28}
                        height={28}
                        className="rounded-md"
                    />
                    {SITE_NAME}
                </Link>
            </div>
        </header>
    );
}
