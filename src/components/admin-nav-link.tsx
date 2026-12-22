'use client';

// The header's Admin link, for a signed-in admin only (Jade, 2026-12-21). The rules are in
// src/lib/admin-nav.ts: nothing loads, and nothing shows, unless /admin left its hint on this
// browser; then Firebase Auth is loaded on demand and admins/<uid> read once per tab session.
import { useEffect, useState } from 'react';
import { LayoutDashboard } from 'lucide-react';

import {
    adminLinkStep,
    initialAdminLink,
    rememberAdmin,
    saveCheck,
} from '@/lib/admin-nav';
import { NavItem } from './site-nav-item';

export function AdminNavLink({ current }: { current: boolean }) {
    const [show, setShow] = useState(false);

    useEffect(() => {
        let stopped = false;
        let unsubscribe: (() => void) | undefined;
        const start = initialAdminLink();
        if (!start.look) return;

        void (async () => {
            if (start.show) setShow(true);
            const [{ adminAuth, isAdmin }, { onAuthStateChanged }] =
                await Promise.all([
                    import('./admin/firebase-auth'),
                    import('@firebase/auth'),
                ]);
            if (stopped) return;
            unsubscribe = onAuthStateChanged(adminAuth(), async (user) => {
                const step = adminLinkStep(user?.uid ?? null);
                if (step === 'check' && user) {
                    const admin = await isAdmin(user);
                    saveCheck(user.uid, admin);
                    if (!admin) rememberAdmin(null);
                    if (!stopped) setShow(admin);
                    return;
                }
                if (step === 'hide') rememberAdmin(null);
                if (!stopped) setShow(step === 'show');
            });
        })();

        return () => {
            stopped = true;
            unsubscribe?.();
        };
    }, []);

    if (!show) return null;
    return (
        <li>
            <NavItem
                href="/admin"
                current={current}
                icon={<LayoutDashboard aria-hidden />}
            >
                Admin
            </NavItem>
        </li>
    );
}
