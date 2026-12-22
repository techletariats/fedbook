import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin } from 'lucide-react';

import { Card } from '@/components/atoms/card';
import { OfficerAvatars } from '@/components/officer-avatars';
import {
    departmentPath,
    departmentsByState,
    listDepartments,
    officerStandings,
    standingSummary,
    type Department,
} from '@/lib/departments';
import { getDepartmentRows, getProfiles } from '@/lib/profile-store';
import { STATES, locationLabel } from '@/lib/profiles';
import { SHOW_RECORD_SCORE_PUBLICLY } from '@/lib/record-score';

// Profiles come from Firestore, cached for an hour (src/lib/profile-store.ts).
export const revalidate = 3600;

export const metadata: Metadata = {
    title: 'Departments',
    description:
        'Every law enforcement agency with an officer on Fedbook, by state.',
    alternates: { canonical: '/departments' },
};

/** Every department, under its state. */
export default async function DepartmentsPage() {
    const departments = listDepartments(
        await getProfiles(),
        await getDepartmentRows()
    );

    return (
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-12">
            <div className="flex max-w-3xl flex-col gap-2">
                <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                    Departments
                </h1>
                <p className="text-muted-foreground">
                    The {departments.length} agencies the officers on Fedbook
                    belonged to at the time of what they&apos;re known for.
                </p>
            </div>

            <div className="flex flex-col gap-10">
                {departmentsByState(departments).map((group) => {
                    const heading = `state-${group.state || 'none'}`;
                    return (
                        <section
                            key={heading}
                            aria-labelledby={heading}
                            className="flex flex-col gap-4"
                        >
                            <h2
                                id={heading}
                                className="font-heading text-xl font-semibold"
                            >
                                {group.state
                                    ? STATES[group.state]
                                    : 'Other departments'}
                            </h2>
                            <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                                {group.departments.map((d) => (
                                    <li key={d.id}>
                                        <DepartmentCard department={d} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * One department: its name (the card's one link) and place, then its officers' photos with their
 * score colors and "3 profiles · 2 harm · 1 commended", all from the profiles already loaded.
 */
function DepartmentCard({ department: d }: { department: Department }) {
    const standings = officerStandings(d.profiles);
    const summary = standingSummary(standings, SHOW_RECORD_SCORE_PUBLICLY);
    return (
        // Same rhythm as ProfileCard: 16px (20px from sm) sides, name then place, and the officers
        // row along the bottom, so every card in a row lines up whatever its text.
        <Card className="relative h-full justify-between gap-3 px-4 transition-colors hover:ring-foreground/25 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring sm:px-5">
            <div className="flex min-w-0 flex-col gap-0.5">
                <h3 className="font-heading text-base leading-snug font-semibold">
                    <Link
                        href={departmentPath(d.name)}
                        className="outline-none group-hover/card:underline group-hover/card:underline-offset-4 after:absolute after:inset-0"
                    >
                        {d.name}
                    </Link>
                </h3>
                {/* The place line keeps its height when there's no place, so cards match. */}
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin aria-hidden className="size-3.5 shrink-0" />
                    {d.city || d.state ? (
                        <>
                            <span className="sr-only">Location: </span>
                            {locationLabel(d)}
                        </>
                    ) : (
                        <span aria-hidden className="invisible">
                            &nbsp;
                        </span>
                    )}
                </p>
            </div>
            <div className="flex items-center gap-3">
                <OfficerAvatars standings={standings} />
                <p className="min-w-0 text-xs text-muted-foreground tabular-nums">
                    {summary.map((part, i) => (
                        <span key={part}>
                            {i > 0 && (
                                <>
                                    <span aria-hidden> · </span>
                                    <span className="sr-only">, </span>
                                </>
                            )}
                            {part}
                        </span>
                    ))}
                </p>
            </div>
        </Card>
    );
}
