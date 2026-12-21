// Police only for now (Jade, 2026-12-20): PUBLIC_ROLES in src/lib/profile-data.ts. Runs the real
// pages and getProfiles() over the fixtures, which include a judge, a prosecutor and a
// politician, with Firestore and Next's cache stubbed out.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fixtureProfiles } from '@/test/fixtures';

vi.mock('next/cache', () => ({
    unstable_cache: (fn: () => unknown) => fn,
}));
vi.mock('@/lib/firestore-profiles', () => ({
    fetchPublishedProfiles: async () => fixtureProfiles(),
    fetchPublishedDepartments: async () => [],
}));

const { getProfile, getProfiles } = await import('@/lib/profile-store');
const { PUBLIC_ROLES, ROLE_CHOICE, isPublicRole } =
    await import('@/lib/profiles');
const rolePage = await import('./[role]/page');
const slugPage = await import('./[role]/[slug]/page');
const findRolePage = await import('./find/[role]/page');
const oldProfilePage = await import('./profile/[id]/page');
const sitemap = (await import('./sitemap')).default;

const NON_POLICE = ['aileen-cannon', 'alvin-bragg', 'bob-menendez'];

/** What a page throws: notFound() and redirects are errors with a digest. */
async function thrown(run: () => unknown): Promise<string> {
    try {
        await run();
    } catch (error) {
        return String((error as { digest?: string }).digest ?? error);
    }
    return 'rendered';
}
const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404';

const params = <T extends object>(p: T) => ({
    params: Promise.resolve(p),
    searchParams: Promise.resolve({}),
});

beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('the switch', () => {
    it('is police only, with no role to choose', () => {
        expect(PUBLIC_ROLES).toEqual(['police']);
        expect(ROLE_CHOICE).toBe(false);
        expect(isPublicRole('police')).toBe(true);
        expect(isPublicRole('judges')).toBe(false);
        expect(isPublicRole('nobody')).toBe(false);
    });
});

describe('getProfiles', () => {
    it('leaves out every profile outside PUBLIC_ROLES', async () => {
        const fixtures = fixtureProfiles();
        expect(fixtures.some((p) => p.role !== 'police')).toBe(true);
        const shown = await getProfiles();
        expect(shown.length).toBe(
            fixtures.filter((p) => p.role === 'police').length
        );
        expect(shown.every((p) => p.role === 'police')).toBe(true);
        for (const id of NON_POLICE)
            expect(await getProfile(id)).toBeUndefined();
    });
});

describe('pages of other roles are a 404', () => {
    it('role lists', async () => {
        expect(rolePage.generateStaticParams()).toEqual([{ role: 'police' }]);
        for (const role of ['judges', 'prosecutors', 'politicians'])
            expect(
                await thrown(() => rolePage.default(params({ role }) as never))
            ).toBe(NOT_FOUND);
        // No /police page while police are the only role: it's /find (Jade, 2026-12-20).
        expect(
            await thrown(() =>
                rolePage.default(params({ role: 'police' }) as never)
            )
        ).toMatch(/^NEXT_REDIRECT;replace;\/find;308/);
    });

    it('state lists redirect to /find with the state selected', async () => {
        expect(
            await thrown(() =>
                slugPage.default(
                    params({ role: 'police', slug: 'mn' }) as never
                )
            )
        ).toMatch(/^NEXT_REDIRECT;replace;\/find\?location=Minnesota;308/);
        const all = await slugPage.generateStaticParams();
        expect(all.some((p) => p.slug.length === 2)).toBe(false);
    });

    it('profiles, at their own role or under /police', async () => {
        const cases = [
            { role: 'judges', slug: 'aileen-cannon' },
            { role: 'prosecutors', slug: 'alvin-bragg' },
            { role: 'politicians', slug: 'bob-menendez' },
            { role: 'police', slug: 'aileen-cannon' },
            { role: 'judges', slug: 'fl' },
        ];
        for (const c of cases)
            expect(
                await thrown(() => slugPage.default(params(c) as never))
            ).toBe(NOT_FOUND);
        expect(
            await thrown(() =>
                slugPage.default(
                    params({ role: 'police', slug: 'derek-chauvin' }) as never
                )
            )
        ).toBe('rendered');
    });

    it('old /profile/<id> links of other roles', async () => {
        expect(
            await thrown(() =>
                oldProfilePage.default(params({ id: 'aileen-cannon' }) as never)
            )
        ).toBe(NOT_FOUND);
        expect(
            await thrown(() =>
                oldProfilePage.default(params({ id: 'derek-chauvin' }) as never)
            )
        ).toMatch(/^NEXT_REDIRECT;replace;\/police\/derek-chauvin;308/);
    });

    it('leaves no static params for other roles', async () => {
        const all = await slugPage.generateStaticParams();
        expect(all.every((p) => p.role === 'police')).toBe(true);
        expect(all.map((p) => p.slug)).not.toContain('aileen-cannon');
    });
});

describe('/find/<role>', () => {
    it('redirects every role to /find, keeping the search and filters', async () => {
        const run = (role: string, searchParams = {}) =>
            thrown(() =>
                findRolePage.default({
                    params: Promise.resolve({ role }),
                    searchParams: Promise.resolve(searchParams),
                } as never)
            );
        expect(await run('police')).toMatch(
            /^NEXT_REDIRECT;replace;\/find;308/
        );
        expect(
            await run('police', { q: 'floyd', location: 'mn', role: 'police' })
        ).toMatch(/^NEXT_REDIRECT;replace;\/find\?q=floyd&location=mn;308/);
        expect(await run('judges')).toMatch(
            /^NEXT_REDIRECT;replace;\/find;308/
        );
        expect(await run('sheriffs')).toBe(NOT_FOUND);
    });
});

describe('sitemap', () => {
    it('lists police only, and no /find/<role> pages', async () => {
        const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
        expect(urls).toContain('/find');
        expect(urls).not.toContain('/police');
        expect(urls).not.toContain('/police/mn');
        expect(urls).toContain('/police/derek-chauvin');
        expect(urls.some((u) => u.startsWith('/find/'))).toBe(false);
        for (const u of urls)
            expect(u).not.toMatch(/^\/(judges|prosecutors|politicians)\b/);
        for (const id of NON_POLICE)
            expect(urls.some((u) => u.endsWith(`/${id}`))).toBe(false);
    });
});
