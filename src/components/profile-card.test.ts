import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { NO_RECORD_LABEL, recordLineParts } from '@/lib/profile-data';
import { profilePath } from '@/lib/profiles';
import {
    SCORE_LABEL,
    SCORE_SHORT_LABEL,
    recordScore,
    scoreBand,
    scoreColor,
} from '@/lib/record-score';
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

    it('shows the record on one truncated line, with the full text as its title, and no pills', () => {
        for (const profile of fixtureProfiles()) {
            const html = card({ profile });
            const parts = recordLineParts(profile);
            expect(html, profile.id).not.toContain('rounded-full');
            if (parts.length === 0) {
                expect(html, profile.id).not.toContain('Record: ');
                continue;
            }
            expect(html, profile.id).toContain('Record: </span>');
            expect(html, profile.id).toContain(
                `class="line-clamp-1 min-w-0" title="${parts.join(' · ')}"`
            );
            const at = parts.map((p) => html.indexOf(`${p}</span>`));
            expect(at.every((i) => i > 0)).toBe(true);
            expect([...at].sort((a, b) => a - b)).toEqual(at);
        }
    });

    it('shows a lawsuit; NO_RECORD_LABEL only for a sourced "no case"; and an empty line of the same height with no data', () => {
        const base = fixtureProfiles()[0];
        const empty = {
            ...base,
            caseStatus: undefined,
            employment: { employed: 'unknown' as const },
            events: [],
        };
        const blank = card({ profile: empty });
        expect(blank).not.toContain(NO_RECORD_LABEL);
        expect(blank).not.toContain('Record: ');
        expect(blank).toContain('<p aria-hidden="true" class="invisible">');
        const noCase = card({
            profile: {
                ...empty,
                caseStatus: {
                    value: 'none',
                    date: '2024-01-01',
                    url: 'https://example.com',
                },
            },
        });
        expect(noCase).toContain(`title="${NO_RECORD_LABEL}"`);
        expect(noCase).not.toContain('class="invisible"');
        const sued = card({
            profile: {
                ...empty,
                events: [
                    {
                        type: 'lawsuit',
                        date: '2020-03-04',
                        description: 'Sued',
                        url: 'https://example.com',
                    },
                ],
            },
        });
        expect(sued).toContain('title="Lawsuit"');
        expect(sued).not.toContain(NO_RECORD_LABEL);
    });

    it('shows the score bar on every card, with its accessible label, "0 Neutral" at 0', () => {
        const profile = fixtureProfiles()[0];
        expect(card({ profile })).not.toContain(SCORE_LABEL);
        const html = card({ profile, score: 30 });
        expect(SCORE_SHORT_LABEL).toBe('Harm level');
        expect(html).toContain(scoreLabel(30));
        expect(html).toContain(`>${SCORE_SHORT_LABEL}</span>`);
        expect(html).toContain('>30 Moderate</span>');
        // One solid tint across the bar, no fill to the score.
        expect(html).not.toContain('width:30%');
        expect(html).toContain(`background-color:${scoreColor(30, 0.32)}`);
        const zero = card({ profile, score: 0 });
        expect(zero).toContain(scoreLabel(0));
        expect(zero).toContain('>0 Neutral</span>');
        expect(zero).toContain(`background-color:${scoreColor(0, 0.32)}`);
    });

    it('turns the bar green, "Commended · N Honors", only at 0 with a commendation', () => {
        const base = fixtureProfiles()[0];
        const commendation = {
            date: '2019-05-01',
            type: 'commendation' as const,
            description: 'Received a lifesaving award.',
            url: 'https://example.com/award',
        };
        const profile = { ...base, events: [commendation] };
        const zero = card({ profile, score: 0 });
        // "Commended · 1 Honor" in place of "Harm level · 0 ..." (Jade, 2026-12-21).
        expect(zero).toContain('<span>Commended</span>');
        expect(zero).toContain('>1 Honor</span>');
        expect(zero).not.toContain(`>${SCORE_SHORT_LABEL}</span>`);
        expect(zero).toContain(
            'aria-label="Commended · 1 Honor. No documented harm in the record."'
        );
        expect(zero).toContain(`background-color:${scoreColor(0, 0.32, true)}`);
        expect(scoreColor(0, 0.32, true)).not.toBe(scoreColor(0, 0.32));
        const two = card({
            profile: {
                ...base,
                events: [commendation, { ...commendation, date: '2021-01-01' }],
            },
            score: 0,
        });
        expect(two).toContain('>2 Honors</span>');
        // Harm above 0 keeps its band and color; the commendation stays in the timeline.
        const harmed = card({ profile, score: 30 });
        expect(harmed).toContain(`>${SCORE_SHORT_LABEL}</span>`);
        expect(harmed).toContain('>30 Moderate</span>');
        expect(harmed).toContain(scoreLabel(30));
        expect(harmed).toContain(`background-color:${scoreColor(30, 0.32)}`);
        // Without a commendation, 0 stays grey.
        const neutral = card({ profile: base, score: 0 });
        expect(neutral).toContain(`>${SCORE_SHORT_LABEL}</span>`);
        expect(neutral).toContain('>0 Neutral</span>');
    });

    it('keeps the admin extras: its own link, the score at 0, and children', () => {
        const profile = fixtureProfiles()[0];
        const html = card({
            profile,
            href: `/admin/profiles/${profile.id}`,
            score: 0,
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
        // Every card has the bar, so every footer matches.
        expect(html.match(/role="img"/g)).toHaveLength(
            fixtureProfiles().length
        );
    });

    it('renders every profile, with its score', () => {
        const profiles = fixtureProfiles();
        const html = renderToStaticMarkup(
            createElement(ProfileList, { profiles })
        );
        expect(links(html)).toHaveLength(profiles.length);
        for (const p of profiles) {
            const { score } = recordScore(p);
            expect(html, p.id).toContain(scoreLabel(score));
        }
    });
});
