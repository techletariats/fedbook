'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';

/**
 * A YouTube video that loads nothing from YouTube until it's played. The thumbnail goes through
 * Next's image optimizer (next.config.ts allows i.ytimg.com), so the browser only talks to
 * Fedbook. Playing swaps in the youtube-nocookie.com player. Without JavaScript the thumbnail is
 * a plain link to the video on YouTube.
 */
export function LiteYouTube({
    videoId,
    title,
    url,
}: {
    videoId: string;
    title: string;
    /** The video's page on YouTube, for the no-JavaScript link. */
    url: string;
}) {
    const [playing, setPlaying] = useState(false);
    const player = useRef<HTMLIFrameElement>(null);

    // Keyboard and screen reader users land in the player they just started.
    useEffect(() => {
        if (playing) player.current?.focus();
    }, [playing]);

    if (playing)
        return (
            <iframe
                ref={player}
                title={title}
                src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="aspect-video w-full bg-black"
            />
        );

    return (
        <a
            href={url}
            onClick={(e) => {
                e.preventDefault();
                setPlaying(true);
            }}
            className="group/play relative block aspect-video w-full overflow-hidden bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
        >
            <Image
                src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
                alt=""
                fill
                sizes="(min-width: 48rem) 45rem, 100vw"
                className="object-cover"
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover/play:bg-black/35">
                <span className="flex items-center gap-2 rounded-full bg-black/80 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/30">
                    <Play aria-hidden className="size-4 fill-current" />
                    Play
                    <span className="sr-only"> video: {title}</span>
                </span>
            </span>
        </a>
    );
}
