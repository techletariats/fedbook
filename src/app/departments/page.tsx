import type { Metadata } from 'next';
import Link from 'next/link';

import {
    departmentPath,
    departmentsByState,
    listDepartments,
} from '@/lib/departments';
import { getDepartmentRows, getProfiles } from '@/lib/profile-store';
import { STATES, locationLabel } from '@/lib/profiles';

// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

export const metadata: Metadata = {
    title: 'Departments',
    description:
        'Every police department, court, prosecutor and public office with a profile on Fedbook, by state.',
    alternates: { canonical: '/departments' },
};

/** Every department, under its state. */
export default async function DepartmentsPage() {
    const departments = listDepartments(
        await getProfiles(),
        await getDepartmentRows()
    );

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12">
            <div className="flex flex-col gap-2">
                <h1 className="font-heading text-3xl font-semibold tracking-tight">
                    Departments
                </h1>
                <p className="text-muted-foreground">
                    The {departments.length} agencies, courts and offices the
                    people on Fedbook belonged to at the time of what
                    they&apos;re known for.
                </p>
            </div>

            {departmentsByState(departments).map((group) => {
                const heading = `state-${group.state || 'none'}`;
                return (
                    <section
                        key={heading}
                        aria-labelledby={heading}
                        className="flex flex-col gap-3"
                    >
                        <h2
                            id={heading}
                            className="font-heading text-xl font-semibold"
                        >
                            {group.state
                                ? STATES[group.state]
                                : 'Other departments'}
                        </h2>
                        <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10">
                            {group.departments.map((d) => (
                                <li
                                    key={d.id}
                                    className="relative flex items-center justify-between gap-4 px-4 py-3 first:rounded-t-xl last:rounded-b-xl hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring"
                                >
                                    <div className="min-w-0">
                                        <Link
                                            href={departmentPath(d.name)}
                                            className="font-medium underline underline-offset-4 outline-none after:absolute after:inset-0"
                                        >
                                            {d.name}
                                        </Link>
                                        {d.city && (
                                            <p className="text-sm text-muted-foreground">
                                                {locationLabel(d)}
                                            </p>
                                        )}
                                    </div>
                                    <p className="shrink-0 text-sm text-muted-foreground tabular-nums">
                                        {d.profiles.length}
                                        {d.profiles.length === 1
                                            ? ' profile'
                                            : ' profiles'}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}
