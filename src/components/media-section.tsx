import Image from 'next/image';
import { ExternalLink } from 'lucide-react';

import { ChangeTag, Was, marked } from '@/components/change-mark';
import { LiteYouTube } from '@/components/lite-youtube';
import type { ItemChange } from '@/lib/profile-diff';
import {
    PHOTO_LICENSES,
    formatDate,
    type MediaItem,
    type Profile,
} from '@/lib/profiles';

type Of<T extends MediaItem['type']> = Extract<MediaItem, { type: T }>;

const external = (
    <>
        <ExternalLink aria-hidden className="inline size-3.5 align-baseline" />
        <span className="sr-only"> (opens in a new tab)</span>
    </>
);

const linkClass = 'underline underline-offset-4';

/** A link to another site: opens in a new tab, and says so. */
export function OutLink({
    href,
    children,
    className = linkClass,
}: {
    href: string;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <a href={href} target="_blank" rel="noreferrer" className={className}>
            {children}
            {external}
        </a>
    );
}

/** "nytimes.com · Jun 1, 2020", leaving out what's missing. */
function Byline({ source, date }: { source: string; date: string }) {
    if (!source && !date) return null;
    return (
        <p className="text-sm text-muted-foreground">
            {source}
            {source && date && ' · '}
            {date && <time dateTime={date}>{formatDate(date)}</time>}
        </p>
    );
}

/** "Photo: Jane Photographer · CC BY 4.0 · Wikimedia Commons", with links, as the license asks. */
export function PhotoCredit({ item }: { item: Of<'photo'> }) {
    const license = PHOTO_LICENSES[item.license];
    return (
        <>
            Photo: {item.credit}
            {' · '}
            {item.licenseUrl ? (
                <OutLink href={item.licenseUrl}>{license.label}</OutLink>
            ) : (
                license.label
            )}
            {' · '}
            <OutLink href={item.url}>{item.source || 'Source'}</OutLink>
        </>
    );
}

function Photo({ item }: { item: Of<'photo'> }) {
    return (
        <figure className="flex flex-col overflow-hidden rounded-xl ring-1 ring-foreground/10">
            <a
                href={`/profiles/media/${item.file}`}
                target="_blank"
                rel="noreferrer"
                className="relative block aspect-[4/3] bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
            >
                <Image
                    src={`/profiles/media/${item.file}`}
                    alt={item.alt}
                    fill
                    sizes="(min-width: 48rem) 22rem, (min-width: 40rem) 50vw, 100vw"
                    className="object-cover"
                />
                <span className="sr-only">
                    {' '}
                    (full size, opens in a new tab)
                </span>
            </a>
            <figcaption className="flex flex-col gap-1 p-3 text-sm">
                {item.title && <span>{item.title}</span>}
                {item.date && (
                    <time
                        dateTime={item.date}
                        className="text-muted-foreground"
                    >
                        {formatDate(item.date)}
                    </time>
                )}
                <span className="text-muted-foreground">
                    <PhotoCredit item={item} />
                </span>
            </figcaption>
        </figure>
    );
}

function Video({ item }: { item: Of<'youtube'> }) {
    return (
        <div className="flex flex-col overflow-hidden rounded-xl ring-1 ring-foreground/10">
            <LiteYouTube
                videoId={item.videoId}
                title={item.title}
                url={item.url}
            />
            <div className="flex flex-col gap-1 p-4">
                <Byline source={item.source} date={item.date} />
                <p className="font-medium">{item.title}</p>
                <p className="text-sm">
                    <OutLink href={item.url}>Watch on YouTube</OutLink>
                </p>
            </div>
        </div>
    );
}

function Article({ item }: { item: Of<'article'> }) {
    return (
        <div className="flex flex-col gap-1 rounded-xl p-4 ring-1 ring-foreground/10">
            <Byline source={item.source} date={item.date} />
            <OutLink href={item.url} className={`font-medium ${linkClass}`}>
                {item.title}
            </OutLink>
        </div>
    );
}

/** A post on X, shown as a static card: no X script, nothing loaded from X. */
function Post({ item }: { item: Of<'tweet'> }) {
    return (
        <div className="flex flex-col gap-2 rounded-xl p-4 ring-1 ring-foreground/10">
            <Byline source={item.source} date={item.date} />
            {item.title && <p className="font-medium">{item.title}</p>}
            {item.text && (
                <blockquote
                    cite={item.url}
                    className="border-s-2 border-foreground/30 ps-3 leading-relaxed whitespace-pre-line"
                >
                    {item.text}
                </blockquote>
            )}
            <p className="text-sm">
                <OutLink href={item.url}>View the post on X</OutLink>
            </p>
        </div>
    );
}

const GROUPS = [
    { type: 'photo', id: 'photos', label: 'Photos' },
    { type: 'youtube', id: 'videos', label: 'Videos' },
    { type: 'article', id: 'articles', label: 'Articles' },
    { type: 'tweet', id: 'posts', label: 'Posts' },
] as const;

/**
 * A profile's photos, videos, articles and posts (its `media`), grouped, with links to jump
 * between groups. Plain sections rather than tabs, so every group works without JavaScript and
 * reads in order with a screen reader.
 */
export function MediaSection({
    profile,
    changes,
}: {
    profile: Profile;
    /** Admin review only: the media with what a revision adds, changes and removes. */
    changes?: ItemChange<MediaItem>[];
}) {
    const rows: ItemChange<MediaItem>[] =
        changes ?? profile.media.map((item) => ({ item, fields: [] }));
    const groups = GROUPS.map((g) => ({
        ...g,
        items: rows.filter((m) => m.item.type === g.type),
        count: rows.filter(
            (m) => m.item.type === g.type && m.kind !== 'removed'
        ).length,
    })).filter((g) => g.items.length > 0);
    if (groups.length === 0) return null;

    return (
        <section aria-labelledby="media" className="flex flex-col gap-4">
            <h2 id="media" className="font-heading text-xl font-semibold">
                Photos, video and posts
            </h2>
            {groups.length > 1 && (
                <nav aria-label="Media">
                    <ul className="flex flex-wrap gap-2">
                        {groups.map((g) => (
                            <li key={g.id}>
                                <a
                                    href={`#${g.id}`}
                                    className="inline-flex min-h-8 items-center rounded-full border border-control px-3 py-1 text-sm underline underline-offset-4 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                    {g.label} ({g.count})
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}
            {groups.map((g) => (
                <section
                    key={g.id}
                    aria-labelledby={g.id}
                    className="flex flex-col gap-3"
                >
                    <h3
                        id={g.id}
                        className="scroll-mt-20 font-heading text-lg font-medium"
                    >
                        {g.label}
                    </h3>
                    <ul
                        className={
                            g.type === 'photo'
                                ? 'grid gap-3 sm:grid-cols-2'
                                : 'flex flex-col gap-3'
                        }
                    >
                        {g.items.map(
                            ({ item, kind, anchor, before, fields }) => (
                                <li
                                    key={`${kind ?? ''}${item.url}`}
                                    id={anchor}
                                    tabIndex={kind && -1}
                                    data-change={kind}
                                    className={
                                        kind &&
                                        marked('flex flex-col gap-2', kind)
                                    }
                                >
                                    {kind && <ChangeTag kind={kind} />}
                                    {kind ? (
                                        <div className="change-text">
                                            <Item item={item} />
                                        </div>
                                    ) : (
                                        <Item item={item} />
                                    )}
                                    {before && fields.length > 0 && (
                                        <Was label={fields.join(', ')}>
                                            {fields
                                                .map((f) =>
                                                    String(
                                                        (
                                                            before as unknown as Record<
                                                                string,
                                                                unknown
                                                            >
                                                        )[f] ?? ''
                                                    )
                                                )
                                                .join(' · ')}
                                        </Was>
                                    )}
                                </li>
                            )
                        )}
                    </ul>
                </section>
            ))}
        </section>
    );
}

function Item({ item }: { item: MediaItem }) {
    return (
        <>
            {item.type === 'photo' && <Photo item={item} />}
            {item.type === 'youtube' && <Video item={item} />}
            {item.type === 'article' && <Article item={item} />}
            {item.type === 'tweet' && <Post item={item} />}
        </>
    );
}
