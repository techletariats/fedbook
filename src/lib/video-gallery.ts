/**
 * The video gallery on profile pages (src/components/video-gallery.tsx): which video is in the
 * main player, and what to tell screen readers when it changes. Pure, so it's tested.
 */

/** The YouTube thumbnail for a video. Always loaded through Next's image optimizer. */
export function youtubeThumbnail(videoId: string): string {
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export interface GalleryState {
    /** The video in the main player. */
    index: number;
    /** Whether the main player is playing (the YouTube player is loaded). */
    playing: boolean;
}

export const GALLERY_START: GalleryState = { index: 0, playing: false };

/**
 * Puts video `index` in the main player. A playing player keeps playing the new video (the switch
 * is a click, so it may start); otherwise the new video shows its poster. Choosing the current
 * video, or one that doesn't exist, changes nothing.
 */
export function selectVideo(
    state: GalleryState,
    index: number,
    count: number
): GalleryState {
    if (!Number.isInteger(index) || index < 0 || index >= count) return state;
    if (index === state.index) return state;
    return { index, playing: state.playing };
}

/** What the player region says after a switch: "Now playing: Title" or "Now showing: Title". */
export function galleryAnnouncement(title: string, playing: boolean): string {
    return `${playing ? 'Now playing' : 'Now showing'}: ${title}`;
}
