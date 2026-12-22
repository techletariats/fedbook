import type { Metadata } from 'next';

import { AdminGate } from '@/components/admin/admin-gate';
import { AdminSessionProvider } from '@/components/admin/admin-session';

// The admin dashboard (Jade, 2026-12-20): review drafts, publish, edit. Linked only by the header’s Admin button (signed-in admins),
// kept out of search (here and in robots.txt), and useless without an admin account: every read
// and write goes through the Firestore rules with the admin's own sign-in.
export const metadata: Metadata = {
    title: 'Admin',
    robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
    return (
        <AdminSessionProvider>
            <AdminGate>{children}</AdminGate>
        </AdminSessionProvider>
    );
}
