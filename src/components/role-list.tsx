import Link from 'next/link';

import { ProfileList } from '@/components/profile-card';
import { getProfiles } from '@/lib/profile-store';
import {
    ROLES,
    STATES,
    listPath,
    statesFor,
    type Role,
    type StateCode,
} from '@/lib/profiles';

/** Everyone in a role, or in one state, with links to each state that has profiles. */
export async function RoleList({
    role,
    state,
}: {
    role: Role;
    state?: StateCode;
}) {
    const everyone = await getProfiles();
    const profiles = everyone.filter(
        (p) => p.role === role && (!state || p.state === state)
    );
    const states = statesFor(everyone, role);
    const heading = state
        ? `${ROLES[role].label} in ${STATES[state]}`
        : ROLES[role].label;

    return (
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-12 [&>*]:max-w-3xl">
            <h1 className="font-heading text-3xl font-semibold tracking-tight">
                {heading}
            </h1>
            <p role="status" className="text-sm text-muted-foreground">
                {profiles.length === 1
                    ? '1 profile'
                    : `${profiles.length} profiles`}
            </p>

            {states.length > 0 && (
                <nav aria-label="By state">
                    <ul className="flex flex-wrap gap-2">
                        <li>
                            <Link
                                href={listPath(role)}
                                aria-current={!state ? 'page' : undefined}
                                className="block rounded-full border border-control px-3 py-1 text-sm focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none aria-[current=page]:bg-foreground aria-[current=page]:text-background"
                            >
                                All states
                            </Link>
                        </li>
                        {states.map(({ state: s, count }) => (
                            <li key={s}>
                                <Link
                                    href={listPath(role, s)}
                                    aria-current={
                                        s === state ? 'page' : undefined
                                    }
                                    className="block rounded-full border border-control px-3 py-1 text-sm focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none aria-[current=page]:bg-foreground aria-[current=page]:text-background"
                                >
                                    {STATES[s]} ({count})
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}

            {profiles.length > 0 ? (
                <ProfileList profiles={profiles} />
            ) : (
                <p>
                    No profiles here yet.{' '}
                    <Link href="/find" className="underline underline-offset-4">
                        Find anyone
                    </Link>
                    .
                </p>
            )}
        </div>
    );
}
