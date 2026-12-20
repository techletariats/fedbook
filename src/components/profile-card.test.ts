import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { caseStatusLabel, employmentLabel } from '@/lib/profile-data';
import { profilePath } from '@/lib/profiles';
import { SCORE_SHORT_LABEL, recordScore } from '@/lib/record-score';
import { fixtureProfiles } from '@/test/fixtures';
import { ProfileCard, ProfileList } from './profile-card';

const card = (...args: Parameters<typeof ProfileCard>) =>
    renderToStaticMarkup(createElement(ProfileCard, ...args));

const links = (html: string) => [
    ...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g),
];

describe('ProfileCard', () => {
    it('is one link to the profile, named by the person', () => {
        for (const profile of fixtureProfiles()) {
            const found = links(card({ profile }));
            expect(found, profile.id).toHaveLength(1);
            expect(found[0][1]).toBe(profilePath(profile));
            expect(found[0][2]).toBe(profile.name);
        }
    });

    it('shows the department as text, with its label for screen readers', () => {
        const profile = fixtureProfiles()[0];
        const html = card({ profile });
        expect(html).toContain('Department: </span>');
        expect(html).toContain(profile.department);
        expect(html).not.toContain('/departments/');
    });

    it('shows how they left and the case status as chips', () => {
        for (const profile of fixtureProfiles()) {
            const html = card({ profile });
            for (const label of [
                employmentLabel(profile),
                caseStatusLabel(profile),
            ].filter(Boolean))
                expect(html, profile.id).toContain(`>${label}</span>`);
        }
    });

    it('shows the Documented harm badge only above 0 on public cards', () => {
        const profile = fixtureProfiles()[0];
        expect(card({ profile, score: 0 })).not.toContain(SCORE_SHORT_LABEL);
        expect(card({ profile, score: 40 })).toContain(SCORE_SHORT_LABEL);
    });

    it('keeps the admin extras: its own link, the badge at 0, and children', () => {
        const profile = fixtureProfiles()[0];
        const html = card({
            profile,
            href: `/admin/profiles/${profile.id}`,
            score: 0,
            showZeroScore: true,
            children: createElement('p', null, 'Added today'),
        });
        expect(links(html).map((l) => l[1])).toEqual([
            `/admin/profiles/${profile.id}`,
        ]);
        expect(html).toContain(SCORE_SHORT_LABEL);
        expect(html).toContain('<p>Added today</p>');
    });
});

describe('ProfileList', () => {
    it('makes every row the same height and keeps each card’s lines in place', () => {
        const html = renderToStaticMarkup(
            createElement(ProfileList, { profiles: fixtureProfiles() })
        );
        expect(html).toContain('sm:auto-rows-fr');
        expect(html).toContain('sm:min-h-[1.375rem]');
    });

    it('renders every profile with its score', () => {
        const profiles = fixtureProfiles();
        const html = renderToStaticMarkup(
            createElement(ProfileList, { profiles })
        );
        expect(links(html)).toHaveLength(profiles.length);
        for (const p of profiles)
            if (recordScore(p).score > 0)
                expect(html).toContain(`${recordScore(p).score}</span>`);
    });
});
