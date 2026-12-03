import Link from 'next/link';
import { ExternalLink } from 'lucide-react';

import { SITE_NAME, SUBMIT_URL } from '@/lib/site';

const linkClass =
    'rounded-md px-2 py-1 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none';

/** Top bar on every page: the wordmark, Police, Browse, and the form for suggesting a profile. */
export function SiteHeader() {
    return (
        <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
            <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
                <Link
                    href="/"
                    className="shrink-0 rounded-md font-heading text-lg font-semibold tracking-tight focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                    {SITE_NAME}
                </Link>
                <nav aria-label="Main" className="ms-auto">
                    <ul className="flex flex-wrap items-center gap-1">
                        <li>
                            <Link href="/police" className={linkClass}>
                                Police
                            </Link>
                        </li>
                        <li>
                            <Link href="/browse" className={linkClass}>
                                Browse
                            </Link>
                        </li>
                        <li>
                            <a
                                href={SUBMIT_URL}
                                target="_blank"
                                rel="noreferrer"
                                className={`${linkClass} inline-flex items-center gap-1`}
                            >
                                Suggest a profile
                                <ExternalLink
                                    aria-hidden
                                    className="size-3.5"
                                />
                                <span className="sr-only">
                                    (opens in a new tab)
                                </span>
                            </a>
                        </li>
                    </ul>
                </nav>
            </div>
        </header>
    );
}
