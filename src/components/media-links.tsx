import { ExternalLink } from 'lucide-react';

import { formatDate, type MediaItem } from '@/lib/profiles';

type VideoItem = Extract<MediaItem, { type: 'youtube' }>;

const external = (
    <>
        <ExternalLink aria-hidden className="inline size-3.5 align-baseline" />
        <span className="sr-only"> (opens in a new tab)</span>
    </>
);

export const linkClass = 'underline underline-offset-4';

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
export function Byline({ source, date }: { source: string; date: string }) {
    if (!source && !date) return null;
    return (
        <p className="text-sm text-muted-foreground">
            {source}
            {source && date && ' · '}
            {date && <time dateTime={date}>{formatDate(date)}</time>}
        </p>
    );
}

/** Under a video: source · date, the title, and a link to it on YouTube. */
export function VideoCaption({ item }: { item: VideoItem }) {
    return (
        <div className="flex flex-col gap-1 p-4">
            <Byline source={item.source} date={item.date} />
            <p className="font-medium">{item.title}</p>
            <p className="text-sm">
                <OutLink href={item.url}>Watch on YouTube</OutLink>
            </p>
        </div>
    );
}
