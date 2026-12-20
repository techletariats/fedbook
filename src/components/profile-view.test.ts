import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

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
        after.title = 'Sergeant';
        const html = render({
            profile: after,
            changes: diffProfile(before, after),
        });
        expect(html).toContain('data-change="added"');
        expect(html).toContain('id="change-event-0"');
        expect(html).toContain('data-change="removed"');
        expect(html).toContain('id="change-field-title"');
        expect(html).toContain(
            `Was: <s class="break-words">${before.title}</s>`
        );
        expect(html).toMatch(/>New</);
        expect(html).toMatch(/>Removed</);
        expect(html).toMatch(/>Changed</);
    });
});
