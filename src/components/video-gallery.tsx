'use client';

import { useState, useSyncExternalStore } from 'react';
import Image from 'next/image';

import { LiteYouTube } from '@/components/lite-youtube';
import { VideoCaption } from '@/components/media-links';
import type { MediaItem } from '@/lib/profiles';
import {
    GALLERY_START,
    galleryAnnouncement,
    selectVideo,
    youtubeThumbnail,
} from '@/lib/video-gallery';

type VideoItem = Extract<MediaItem, { type: 'youtube' }>;

const noSubscribe = () => () => {};

/**
 * Several videos in the space of one (Jade, 2026-12-20): one play-on-click player with its
 * caption, and a row of thumbnails that put a video in the player. Nothing loads from YouTube
 * before a click. Without JavaScript the thumbnails are links to the videos on YouTube, so every
 * video is still there.
 */
export function VideoGallery({ videos }: { videos: VideoItem[] }) {
    const [state, setState] = useState(GALLERY_START);
    const [announcement, setAnnouncement] = useState('');
    // False on the server and during hydration: the thumbnails start as links, then become buttons.
    const interactive = useSyncExternalStore(
        noSubscribe,
        () => true,
        () => false
    );
    const current = videos[state.index] ?? videos[0];

    function choose(index: number) {
        const next = selectVideo(state, index, videos.length);
        if (next === state) return;
        setState(next);
        setAnnouncement(galleryAnnouncement(videos[index].title, next.playing));
    }

    return (
        <div className="flex flex-col overflow-hidden rounded-xl ring-1 ring-foreground/10">
            <LiteYouTube
                key={`${state.index}-${current.videoId}`}
                videoId={current.videoId}
                title={current.title}
                url={current.url}
                autoplay={state.playing}
                onPlay={() => setState((s) => ({ ...s, playing: true }))}
            />
            <VideoCaption item={current} />
            <p role="status" className="sr-only">
                {announcement}
            </p>
            <ul
                aria-label={`All ${videos.length} videos`}
                className="flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto border-t border-foreground/10 px-4 pt-4 pb-4 sm:grid sm:snap-none sm:grid-cols-3 sm:overflow-visible md:grid-cols-4"
            >
                {videos.map((video, index) => {
                    const selected = index === state.index;
                    const body = (link: boolean) => (
                        <>
                            <span
                                className={`relative block aspect-video w-full overflow-hidden rounded-md bg-muted ring-offset-2 ring-offset-background ${
                                    selected
                                        ? 'ring-2 ring-foreground'
                                        : 'ring-1 ring-foreground/10'
                                }`}
                            >
                                <Image
                                    src={youtubeThumbnail(video.videoId)}
                                    alt=""
                                    fill
                                    sizes="(min-width: 48rem) 10rem, (min-width: 40rem) 33vw, 9rem"
                                    className={`object-cover transition-opacity ${
                                        selected
                                            ? ''
                                            : 'group-hover/thumb:opacity-80'
                                    }`}
                                />
                                {selected && (
                                    <span
                                        aria-hidden
                                        className="absolute start-1.5 bottom-1.5 rounded bg-black/80 px-1.5 py-0.5 text-xs font-medium text-white"
                                    >
                                        {state.playing ? 'Playing' : 'Showing'}
                                    </span>
                                )}
                            </span>
                            <span
                                className={`line-clamp-2 text-sm leading-snug ${
                                    selected ? 'font-medium' : ''
                                } ${link ? 'underline underline-offset-4' : ''}`}
                            >
                                {video.title}
                            </span>
                        </>
                    );
                    const itemClass =
                        'group/thumb -m-1.5 flex w-[calc(100%+0.75rem)] flex-col gap-2 rounded-lg p-1.5 text-start outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
                    return (
                        <li
                            key={`${index}-${video.url}`}
                            className="w-36 shrink-0 snap-start sm:w-auto"
                        >
                            {interactive ? (
                                <button
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => choose(index)}
                                    className={`${itemClass} cursor-pointer`}
                                >
                                    {body(false)}
                                </button>
                            ) : (
                                <a
                                    href={video.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-current={selected || undefined}
                                    className={`${itemClass}`}
                                >
                                    {body(true)}
                                    <span className="sr-only">
                                        {' '}
                                        (on YouTube, opens in a new tab)
                                    </span>
                                </a>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
