import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { standingParts } from '@/lib/profile-data';
import { diffProfile } from '@/lib/profile-diff';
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

describe('Record score on the public page', () => {
    it('isn’t shown while SHOW_RECORD_SCORE_PUBLICLY is off', () => {
        for (const profile of fixtureProfiles())
            expect(render({ profile })).not.toMatch(/Record score/);
    });

    it('is built, and shows with its breakdown when turned on', () => {
        const thao = fixtureProfiles().find((p) => p.id === 'tou-thao')!;
        thao.events[0] = { ...thao.events[0], harm: 'death', kind: 'violence' };
        const html = render({ profile: thao, showScore: true });
        expect(html).toMatch(/Record score/);
        expect(html).toContain(thao.events[0].url);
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
