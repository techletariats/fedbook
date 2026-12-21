import { describe, expect, it } from 'vitest';

import {
    GALLERY_START,
    galleryAnnouncement,
    selectVideo,
    youtubeThumbnail,
} from './video-gallery';

describe('selectVideo', () => {
    it('shows the chosen video as a poster when nothing is playing', () => {
        expect(selectVideo(GALLERY_START, 2, 3)).toEqual({
            index: 2,
            playing: false,
        });
    });

    it('keeps playing when the player was playing', () => {
        expect(selectVideo({ index: 0, playing: true }, 1, 3)).toEqual({
            index: 1,
            playing: true,
        });
    });

    it('changes nothing for the current video', () => {
        const state = { index: 1, playing: true };
        expect(selectVideo(state, 1, 3)).toBe(state);
    });

    it('ignores a video that does not exist', () => {
        for (const index of [-1, 3, 1.5, Number.NaN])
            expect(selectVideo(GALLERY_START, index, 3)).toBe(GALLERY_START);
    });
});

describe('galleryAnnouncement', () => {
    it('says whether the new video is playing', () => {
        expect(galleryAnnouncement('Bodycam', false)).toBe(
            'Now showing: Bodycam'
        );
        expect(galleryAnnouncement('Bodycam', true)).toBe(
            'Now playing: Bodycam'
        );
    });
});

describe('youtubeThumbnail', () => {
    it('points at the thumbnail the image optimizer is allowed to fetch', () => {
        expect(youtubeThumbnail('dQw4w9WgXcQ')).toBe(
            'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
        );
    });
});
