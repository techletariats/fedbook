// The header's links (Jade, 2026-12-21: "buttons to the navigation bar for browsing all police and
// browsing all departments") and which one is the current section. Pure: no React or Next imports.
import { PUBLIC_ROLES, ROLE_CHOICE, ROLES } from './profile-data';
import { findPath } from './profiles';

export type NavSection = 'people' | 'departments' | 'admin';

export interface NavLink {
    section: Exclude<NavSection, 'admin'>;
    href: string;
    label: string;
}

/** "Police" while police are the only public role, "People" once visitors choose between roles. */
export const PEOPLE_LABEL = ROLE_CHOICE
    ? 'People'
    : ROLES[PUBLIC_ROLES[0]].label;

export const NAV_LINKS: readonly NavLink[] = [
    { section: 'people', href: findPath(), label: PEOPLE_LABEL },
    { section: 'departments', href: '/departments', label: 'Departments' },
];

const under = (pathname: string, base: string) =>
    pathname === base || pathname.startsWith(`${base}/`);

/**
 * The section a page belongs to, for aria-current: search (/find, /find/<role>), every role's
 * lists and profiles (/police, /police/<state>, /police/<id>) and /browse are people; /departments
 * and its pages are departments; /admin is admin. Anything else (home, about) is none.
 */
export function navSection(pathname: string | null): NavSection | null {
    if (!pathname) return null;
    const path = pathname.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    if (under(path, '/admin')) return 'admin';
    if (under(path, '/departments')) return 'departments';
    if (under(path, '/find') || under(path, '/browse')) return 'people';
    const first = path.split('/')[1] ?? '';
    return PUBLIC_ROLES.some((role) => role === first) ? 'people' : null;
}
