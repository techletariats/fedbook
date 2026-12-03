import type { BuildInfo } from '@/lib/build-info';
import { REPOSITORY_URL } from '@/lib/build-info';
import { SITE_NAME } from '@/lib/site';

const linkClass = 'underline underline-offset-4 hover:text-foreground';

/** Bottom of every page: what Fedbook is, who built it, the source code and the running commit. */
export function SiteFooter({ build }: { build?: BuildInfo }) {
    return (
        <footer className="border-t">
            <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <p>{SITE_NAME} · Government employee accountability index</p>
                <p>
                    Made by{' '}
                    <a href="https://techletariats.com" className={linkClass}>
                        Techletariats
                    </a>
                    {' · '}
                    <a
                        href={REPOSITORY_URL}
                        target="_blank"
                        rel="noreferrer"
                        className={linkClass}
                    >
                        Open source
                    </a>
                    {build && (
                        <>
                            {' · '}
                            {build.commit && build.commitUrl ? (
                                <a
                                    href={build.commitUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={`Build ${build.commit}`}
                                    className={`font-mono text-xs ${linkClass}`}
                                >
                                    {build.commit}
                                </a>
                            ) : (
                                <span className="font-mono text-xs">dev</span>
                            )}
                        </>
                    )}
                </p>
            </div>
        </footer>
    );
}
