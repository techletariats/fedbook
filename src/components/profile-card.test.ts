import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { caseStatusLabel, employmentLabel } from '@/lib/profile-data';
import { profilePath } from '@/lib/profiles';
import { SCORE_LABEL, recordScore, scoreBand } from '@/lib/record-score';
import { fixtureProfiles } from '@/test/fixtures';
import { ProfileCard, ProfileList } from './profile-card';

const card = (...args: Parameters<typeof ProfileCard>) =>
    renderToStaticMarkup(createElement(ProfileCard, ...args));

const links = (html: string) => [
    ...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g),
];

const scoreLabel = (score: number) =>
    `aria-label="${SCORE_LABEL}: ${scoreBand(score)}, ${score} out of 100"`;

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

    it('shows the case status, then how they left, on one status line, with no pills', () => {
        for (const profile of fixtureProfiles()) {
            const html = card({ profile });
            const parts = [
                caseStatusLabel(profile),
                employmentLabel(profile),
            ].filter(Boolean);
            expect(html, profile.id).not.toContain('rounded-full');
            if (parts.length === 0) {
                expect(html, profile.id).not.toContain('Status: ');
                continue;
            }
            expect(html, profile.id).toContain('Status: </span>');
            const at = parts.map((p) => html.indexOf(`${p}</span>`));
            expect(at.every((i) => i > 0)).toBe(true);
            expect([...at].sort((a, b) => a - b)).toEqual(at);
        }
    });

    it('shows the score block, with its accessible label, only above 0 on public cards', () => {
        const profile = fixtureProfiles()[0];
        expect(card({ profile, score: 0 })).not.toContain(SCORE_LABEL);
        const html = card({ profile, score: 60 });
        expect(html).toContain(scoreLabel(60));
        expect(html).toContain('role="img"');
        expect(html).toContain('>60</span>');
        expect(html).toContain('>High</span>');
    });

    it('keeps the admin extras: its own link, the score at 0, and children', () => {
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
        expect(html).toContain(scoreLabel(0));
        expect(html).toContain('<p>Added today</p>');
    });
});

describe('ProfileList', () => {
    it('makes every row the same height and keeps each card’s lines in place', () => {
        const html = renderToStaticMarkup(
            createElement(ProfileList, { profiles: fixtureProfiles() })
        );
        expect(html).toContain('sm:auto-rows-fr');
        expect(html).toContain('sm:min-h-14');
    });

    it('renders every profile, with its score above 0', () => {
        const profiles = fixtureProfiles();
        const html = renderToStaticMarkup(
            createElement(ProfileList, { profiles })
        );
        expect(links(html)).toHaveLength(profiles.length);
        for (const p of profiles) {
            const { score } = recordScore(p);
            if (score > 0) expect(html, p.id).toContain(scoreLabel(score));
        }
    });
});
