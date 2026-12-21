import { describe, expect, it } from 'vitest';

import {
    defaultPhotoUrl,
    headshotUrl,
    mediaPhotoUrl,
    photoType,
    storageObjectUrl,
    uploadName,
} from './photos';

const base =
    'https://firebasestorage.googleapis.com/v0/b/fedbook-93c5f.firebasestorage.app/o/';

describe('photos', () => {
    it('builds public addresses in the bucket, with the path encoded', () => {
        expect(headshotUrl('jane-doe.jpg')).toBe(
            `${base}profiles%2Fjane-doe.jpg?alt=media`
        );
        expect(mediaPhotoUrl('jane-doe-2020.png')).toBe(
            `${base}profiles%2Fmedia%2Fjane-doe-2020.png?alt=media`
        );
        expect(defaultPhotoUrl()).toBe(
            `${base}profiles%2Fdefault.jpg?alt=media`
        );
        expect(storageObjectUrl('profiles/a.jpg')).toBe(
            `${base}profiles%2Fa.jpg`
        );
    });

    it('follows an emulator or another bucket', () => {
        expect(
            headshotUrl('a.jpg', {
                storageOrigin: 'http://127.0.0.1:9199',
                storageBucket: 'demo-fedbook.appspot.com',
            })
        ).toBe(
            'http://127.0.0.1:9199/v0/b/demo-fedbook.appspot.com/o/profiles%2Fa.jpg?alt=media'
        );
    });

    it('knows the photo types', () => {
        expect(photoType('a.JPG')).toBe('image/jpeg');
        expect(photoType('a.jpeg')).toBe('image/jpeg');
        expect(photoType('a.png')).toBe('image/png');
        expect(photoType('a.webp')).toBe('image/webp');
        expect(photoType('a.gif')).toBeUndefined();
        expect(photoType('.gitkeep')).toBeUndefined();
    });

    it('names an upload after the profile, with a random suffix', () => {
        const random = () => '3f9c2a1b';
        expect(
            uploadName(
                'jane-doe',
                { name: 'IMG_1.JPG', type: 'image/jpeg' },
                random
            )
        ).toBe('jane-doe-3f9c2a1b.jpg');
        expect(
            uploadName('jane-doe', { name: 'x.webp', type: '' }, random)
        ).toBe('jane-doe-3f9c2a1b.webp');
        expect(
            uploadName('', { name: 'x.png', type: 'image/png' }, random)
        ).toBe('photo-3f9c2a1b.png');
        expect(
            uploadName('jane-doe', { name: 'x.gif', type: 'image/gif' }, random)
        ).toBeUndefined();
        expect(
            uploadName('jane-doe', { name: 'x.jpg', type: 'image/jpeg' })
        ).toMatch(/^jane-doe-[0-9a-f]{8}\.jpg$/);
    });
});
