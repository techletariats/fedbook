'use client';

// The header's links: Police (/find) and Departments, plus Admin for a signed-in admin. A client
// component only to read the path for aria-current; the page itself stays static.
import { usePathname } from 'next/navigation';

import { NAV_LINKS, navSection } from '@/lib/site-nav';
import { AdminNavLink } from './admin-nav-link';
import { NavItem } from './site-nav-item';

export function SiteNav() {
    const section = navSection(usePathname());
    return (
        <nav aria-label="Main" className="ml-auto">
            <ul className="flex items-center gap-0.5 sm:gap-1">
                {NAV_LINKS.map((link) => (
                    <li key={link.section}>
                        <NavItem
                            href={link.href}
                            current={section === link.section}
                        >
                            {link.label}
                        </NavItem>
                    </li>
                ))}
                <AdminNavLink current={section === 'admin'} />
            </ul>
        </nav>
    );
}
