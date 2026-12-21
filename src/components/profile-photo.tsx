'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { Maximize2, X } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * The profile's photo. A real photo opens larger in a dialog (Esc, the close button or a click
 * outside closes it); the default placeholder is shown as is.
 */
export function ProfilePhoto({
    src,
    alt,
    name,
    zoomable,
    focusTop = false,
    caption,
}: {
    src: string;
    alt: string;
    name: string;
    /** False for the default placeholder, which isn't a photo of them. */
    zoomable: boolean;
    /** Crop toward the face, for photos that aren't headshots. */
    focusTop?: boolean;
    /** Credit shown under the enlarged photo. */
    caption?: ReactNode;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const thumb = (
        <Image
            src={src}
            alt={alt}
            width={176}
            height={176}
            priority
            className={`size-full object-cover ${focusTop ? 'object-[50%_20%]' : ''}`}
        />
    );
    const frame =
        'relative block size-32 shrink-0 overflow-hidden rounded-2xl bg-muted ring-1 ring-foreground/10 sm:size-36 lg:size-44';

    if (!zoomable) return <div className={frame}>{thumb}</div>;

    return (
        <>
            <button
                type="button"
                onClick={() => dialog.current?.showModal()}
                className={`${frame} group/photo cursor-zoom-in outline-none focus-visible:ring-3 focus-visible:ring-ring`}
                aria-label={`Enlarge photo of ${name}`}
            >
                {thumb}
                <span
                    aria-hidden
                    className="absolute right-2 bottom-2 grid size-7 place-items-center rounded-full bg-background/80 opacity-0 backdrop-blur transition-opacity group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100"
                >
                    <Maximize2 className="size-3.5" />
                </span>
            </button>
            <dialog
                ref={dialog}
                aria-label={`Photo of ${name}`}
                onClick={(e) => {
                    // A click on the backdrop (the dialog itself, not its content) closes it.
                    if (e.target === e.currentTarget) e.currentTarget.close();
                }}
                className="m-auto max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] overflow-visible bg-transparent p-0 text-foreground backdrop:bg-black/80 backdrop:backdrop-blur-sm"
            >
                <figure className="flex flex-col gap-2">
                    <Image
                        src={src}
                        alt={alt}
                        width={1200}
                        height={1200}
                        sizes="(min-width: 768px) 720px, 100vw"
                        className="h-auto max-h-[calc(100dvh-7rem)] w-auto max-w-full rounded-2xl object-contain"
                    />
                    {caption && (
                        <figcaption className="text-xs text-muted-foreground">
                            {caption}
                        </figcaption>
                    )}
                </figure>
                <button
                    type="button"
                    // Opening focuses the close button, not the credit link.
                    autoFocus
                    onClick={() => dialog.current?.close()}
                    className="absolute -top-3 -right-3 grid size-9 place-items-center rounded-full border bg-background shadow outline-none focus-visible:ring-3 focus-visible:ring-ring"
                    aria-label="Close"
                >
                    <X className="size-4" />
                </button>
            </dialog>
        </>
    );
}
