import { describe, expect, it } from 'vitest';

import { NAV_LINKS, PEOPLE_LABEL, navSection } from './site-nav';

describe('NAV_LINKS', () => {
    it('links Police to /find and Departments to /departments while police are the only role', () => {
        expect(PEOPLE_LABEL).toBe('Police');
        expect(NAV_LINKS.map((l) => [l.label, l.href])).toEqual([
            ['Police', '/find'],
            ['Departments', '/departments'],
        ]);
    });
});

describe('navSection', () => {
    it.each([
        ['/find', 'people'],
        ['/find?q=smith', 'people'],
        ['/find/police', 'people'],
        ['/browse', 'people'],
        ['/police', 'people'],
        ['/police/ohio', 'people'],
        ['/police/timothy-loehmann', 'people'],
        ['/departments', 'departments'],
        ['/departments/', 'departments'],
        ['/departments/cleveland-division-of-police', 'departments'],
        ['/admin', 'admin'],
        ['/admin/profiles/x', 'admin'],
    ])('%s is %s', (path, section) => {
        expect(navSection(path)).toBe(section);
    });

    it.each(['/', '/about', '/finder', '/departmentsx', '/judges/x', ''])(
        '%s is no section',
        (path) => {
            expect(navSection(path)).toBeNull();
        }
    );

    it('handles a missing path', () => {
        expect(navSection(null)).toBeNull();
    });
});
