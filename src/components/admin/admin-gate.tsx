'use client';

// Everything under /admin goes through this: the sign-in form when signed out, a note when the
// account isn't an admin, and the admin bar (Profiles, Departments, sign out) when it is.
import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from 'cn';

import { Button } from '@/components/atoms/button';
import { Notice, TextField } from './ui';
import { useAdmin, useSessionState } from './admin-session';

function SignInForm() {
    const { signIn } = useSessionState();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    async function submit(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await signIn(email.trim(), password);
        } catch (e) {
            const code = (e as { code?: string }).code ?? '';
            setError(
                code === 'auth/too-many-requests'
                    ? 'Too many tries. Wait a few minutes, then try again.'
                    : code === 'auth/network-request-failed'
                      ? 'No connection. Check your network and try again.'
                      : 'That email and password don’t match an admin account.'
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-16">
            <div className="flex flex-col gap-1">
                <h1 className="font-heading text-2xl font-semibold tracking-tight">
                    Admin sign in
                </h1>
                <p className="text-sm text-muted-foreground">
                    Review drafts and publish profiles.
                </p>
            </div>
            <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
                {error && <Notice tone="error">{error}</Notice>}
                <TextField
                    label="Email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={setEmail}
                    required
                />
                <TextField
                    label="Password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={setPassword}
                    required
                />
                <Button
                    type="submit"
                    size="lg"
                    className="min-h-10"
                    disabled={busy || !email || !password}
                >
                    {busy ? 'Signing in…' : 'Sign in'}
                </Button>
            </form>
        </div>
    );
}

function Centered({ children }: { children: ReactNode }) {
    return (
        <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-16">
            {children}
        </div>
    );
}

const tabs = [
    { href: '/admin', label: 'Profiles' },
    { href: '/admin/departments', label: 'Departments' },
    { href: '/admin/scores', label: 'Scores' },
];

function AdminBar() {
    const { user, signOut } = useAdmin();
    const pathname = usePathname();
    return (
        <div className="border-b bg-muted/30">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
                <nav aria-label="Admin">
                    <ul className="flex items-center gap-1">
                        {tabs.map((t) => {
                            const current =
                                t.href === '/admin'
                                    ? pathname === '/admin' ||
                                      pathname.startsWith('/admin/profiles')
                                    : pathname.startsWith(t.href);
                            return (
                                <li key={t.href} className="shrink-0">
                                    <Link
                                        href={t.href}
                                        aria-current={
                                            current ? 'page' : undefined
                                        }
                                        className={cn(
                                            'inline-flex min-h-10 items-center rounded-md px-3 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none',
                                            current
                                                ? 'bg-background ring-1 ring-foreground/10'
                                                : 'text-muted-foreground underline underline-offset-4 hover:text-foreground'
                                        )}
                                    >
                                        {t.label}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>
                <div className="ms-auto flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm text-muted-foreground">
                        {user.email}
                    </span>
                    <Button
                        variant="outline"
                        size="lg"
                        className="min-h-10"
                        onClick={signOut}
                    >
                        Sign out
                    </Button>
                </div>
            </div>
        </div>
    );
}

export function AdminGate({ children }: { children: ReactNode }) {
    const { state, signOut } = useSessionState();

    if (state.kind === 'unconfigured')
        return (
            <Centered>
                <Notice tone="warning" title="Admin sign-in isn’t set up">
                    This build has no Firebase web API key. Set
                    NEXT_PUBLIC_FIREBASE_API_KEY (see AGENTS.md, “Admin”).
                </Notice>
            </Centered>
        );
    if (state.kind === 'loading')
        return (
            <Centered>
                <p role="status" className="text-sm text-muted-foreground">
                    Checking your sign-in…
                </p>
            </Centered>
        );
    if (state.kind === 'signed-out') return <SignInForm />;
    if (state.kind === 'not-admin')
        return (
            <Centered>
                <h1 className="font-heading text-2xl font-semibold tracking-tight">
                    Not an admin account
                </h1>
                <p className="text-sm text-muted-foreground">
                    {state.user.email} is signed in but isn’t an admin. An admin
                    is added with <code>pnpm admin:add</code>.
                </p>
                <div>
                    <Button
                        variant="outline"
                        size="lg"
                        className="min-h-10"
                        onClick={signOut}
                    >
                        Sign out
                    </Button>
                </div>
            </Centered>
        );
    return (
        <>
            <AdminBar />
            {children}
        </>
    );
}
