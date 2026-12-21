import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { standingParts } from '@/lib/profile-data';
import { diffProfile } from '@/lib/profile-diff';
import {
    SCORE_LABEL,
    SHOW_RECORD_SCORE_PUBLICLY,
    recordScore,
} from '@/lib/record-score';
import { fixtureProfiles } from '@/test/fixtures';
import { ProfileView } from './profile-view';

// ProfileView is a server component here; React renders it to HTML like the profile page does.
const render = (...args: Parameters<typeof ProfileView>) =>
    renderToStaticMarkup(createElement(ProfileView, ...args));

const HIGHLIGHT = /data-change|id="change-|>(New|Changed|Removed)</;

describe('ProfileView highlights', () => {
    it('shows no highlight markup on the public page', () => {
        for (const profile of fixtureProfiles())
            expect(render({ profile })).not.toMatch(HIGHLIGHT);
    });

    it('renders the same as the public page when nothing changed', () => {
        for (const profile of fixtureProfiles())
            expect(
                render({ profile, changes: diffProfile(profile, profile) })
            ).toBe(render({ profile }));
    });

    it('marks what a revision adds, changes and removes', () => {
        const before = fixtureProfiles().find((p) => p.id === 'tou-thao')!;
        const after = structuredClone(before);
        after.events.push({
            date: '2026-12-17',
            type: 'other',
            description: 'A new event.',
            url: 'https://news.example/new',
        });
        after.sources.shift();
        after.position = 'Sergeant';
        const html = render({
            profile: after,
            changes: diffProfile(before, after),
        });
        expect(html).toContain('data-change="added"');
        expect(html).toContain('id="change-event-0"');
        expect(html).toContain('data-change="removed"');
        expect(html).toContain('id="change-field-position"');
        expect(html).toContain(
            `Was: <s class="break-words">${before.position}</s>`
        );
        expect(html).toMatch(/>New</);
        expect(html).toMatch(/>Removed</);
        expect(html).toMatch(/>Changed</);
    });
});

describe('Documented harm on the public page', () => {
    it('is on', () => {
        expect(SHOW_RECORD_SCORE_PUBLICLY).toBe(true);
    });

    it('isn’t shown when the flag is off', () => {
        for (const profile of fixtureProfiles())
            expect(render({ profile, showScore: false })).not.toContain(
                SCORE_LABEL
            );
    });

    it('shows the breakdown with every source, and no badge in the header (Jade, 2026-12-20)', () => {
        for (const profile of fixtureProfiles()) {
            const html = render({ profile });
            expect(html, profile.id).toContain(SCORE_LABEL);
            expect(html, profile.id).not.toContain('href="#record-score"');
            expect(html, profile.id).toContain('How this is calculated');
            expect(html, profile.id).toContain('It’s not a prediction');
            for (const item of recordScore(profile).items)
                expect(html, profile.id).toContain(`href="${item.url}"`);
        }
    });

    it('marks alleged incidents and labels acquittals', () => {
        const thao = fixtureProfiles().find((p) => p.id === 'tou-thao')!;
        const incident = {
            ...thao.events[0],
            type: 'incident' as const,
            harm: 'death' as const,
            url: 'https://news.example/incident',
        };
        const charged = render({
            profile: {
                ...thao,
                caseStatus: undefined,
                employment: { employed: 'unknown' },
                events: [
                    incident,
                    {
                        date: '2030-01-01',
                        type: 'charged',
                        description: 'Charged.',
                        url: 'https://news.example/charged',
                    },
                ],
            },
        });
        expect(charged).toContain('alleged (half weight)');
        expect(charged).toContain('Moderate');
        const acquitted = render({
            profile: {
                ...thao,
                caseStatus: undefined,
                employment: { employed: 'unknown' },
                events: [
                    incident,
                    {
                        date: '2030-01-01',
                        type: 'acquitted',
                        description: 'Acquitted.',
                        url: 'https://news.example/acquitted',
                    },
                ],
            },
        });
        expect(acquitted).not.toContain('alleged (half weight)');
        expect(acquitted).toMatch(/>acquitted</);
        expect(acquitted).toContain('High');
    });

    it('shows role, position, how they left and the case status, never “Former”', () => {
        const thao = fixtureProfiles().find((p) => p.id === 'tou-thao')!;
        const html = render({ profile: thao });
        expect(html).toMatch(
            /Police<\/span>.*Officer<\/span>.*Fired<\/span>.*Convicted<\/span>/
        );
        // Headlines may say "Former"; the profile's own line never does.
        for (const profile of fixtureProfiles())
            expect(standingParts(profile).join(' '), profile.id).not.toMatch(
                /former/i
            );
    });
});

describe('ProfileView videos', () => {
    const videosOf = (id: string) =>
        fixtureProfiles()
            .find((p) => p.id === id)!
            .media.filter((m) => m.type === 'youtube');

    it('shares one player between several videos, each linked without JavaScript', () => {
        const profile = fixtureProfiles().find(
            (p) => p.id === 'michael-collazo'
        )!;
        const videos = videosOf(profile.id);
        expect(videos.length).toBeGreaterThan(1);
        const html = render({ profile });
        expect(html).toContain(`aria-label="All ${videos.length} videos"`);
        // One player and one caption, for the first video.
        expect(html.match(/>Play</g)).toHaveLength(1);
        expect(html.match(/Watch on YouTube/g)).toHaveLength(1);
        // Every video is a link to YouTube until JavaScript makes it a button.
        for (const video of videos)
            expect(html).toContain(
                `href="${video.url.replace(/&/g, '&amp;')}"`
            );
        expect(html).toContain('aria-current="true"');
        // Nothing from YouTube itself before a click.
        expect(html).not.toContain('youtube-nocookie.com');
        expect(html).not.toMatch(/src="https:\/\/i\.ytimg/);
    });

    it('keeps a single video as a card', () => {
        const profile = fixtureProfiles().find((p) => p.id === 'bob-menendez')!;
        expect(videosOf(profile.id)).toHaveLength(1);
        const html = render({ profile });
        expect(html).not.toMatch(/All \d+ videos/);
        expect(html.match(/Watch on YouTube/g)).toHaveLength(1);
    });

    it('lists each video in the admin review when one changes', () => {
        const before = fixtureProfiles().find(
            (p) => p.id === 'michael-collazo'
        )!;
        const after = structuredClone(before);
        const video = after.media.find((m) => m.type === 'youtube')!;
        video.title = 'A new title';
        const html = render({
            profile: after,
            changes: diffProfile(before, after),
        });
        expect(html).not.toContain('All 2 videos');
        expect(html.match(/Watch on YouTube/g)).toHaveLength(
            videosOf(before.id).length
        );
    });
});
