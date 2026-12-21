'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import {
    FULL_HARM,
    type FilterOption,
    type FilterOptions,
    type HarmRange,
} from '@/lib/filters';
import { HarmRangeField } from '@/components/harm-range';
import { LocationPicker } from '@/components/location-picker';
import { parseLocation } from '@/lib/location';
import { SHOW_RECORD_SCORE_PUBLICLY } from '@/lib/record-score';

type CheckGroup = 'roles' | 'statuses' | 'commended';

const LEGENDS: Record<CheckGroup, string> = {
    roles: 'Role',
    statuses: 'Status',
    commended: 'Commendations',
};

/** True once React runs in the browser; false in the server HTML. */
const useHydrated = () =>
    useSyncExternalStore(
        () => () => {},
        () => true,
        () => false
    );

type Selection = Record<CheckGroup, string[]>;

const selectionOf = (options: FilterOptions): Selection => ({
    roles: options.roles.filter((o) => o.checked).map((o) => o.value),
    statuses: options.statuses.filter((o) => o.checked).map((o) => o.value),
    commended: options.commended.filter((o) => o.checked).map((o) => o.value),
});

/**
 * Role and status checkboxes, a "City or state" picker (only the state filters, for now), the harm
 * level range (HarmRangeField) and "Commended only". They belong to the search form named by `formId`, so
 * the search and the filters always travel together in the URL. Without JavaScript, "Show
 * results" submits the form and the server renders the list. With it, `autoSubmit` updates the
 * results as soon as a box changes (results stay on the same page, so it isn't a change of
 * context), and back and forward put the boxes back. Collapsible on every width, and starts closed
 * so results come first on a phone; with JavaScript, `openOnWide` opens it on wide screens.
 */
export function FilterPanel({
    formId,
    options,
    params,
    location = '',
    harm = FULL_HARM,
    query,
    activeCount,
    resetHref,
    autoSubmit = false,
    resultsCount,
    openOnWide = false,
    title = 'Filters',
    submitLabel = 'Show results',
    applyWhenChanged = false,
}: {
    formId: string;
    options: FilterOptions;
    /** Each group's name in the URL, from FILTER_PARAMS. */
    params: Record<CheckGroup | 'location' | 'harm', string>;
    /** The location text in the URL. */
    location?: string;
    /** The harm level range in the URL. Shown while SHOW_RECORD_SCORE_PUBLICLY is on. */
    harm?: HarmRange;
    /** The search text in the URL. Given, the panel has a name box at the top (on /find). */
    query?: string;
    activeCount: number;
    resetHref: string;
    autoSubmit?: boolean;
    /** With autoSubmit, a link down to the results, for narrow screens where they're below. */
    resultsCount?: number;
    openOnWide?: boolean;
    title?: string;
    submitLabel?: string;
    /** A full-width submit, on only once something differs from the URL (on /find). */
    applyWhenChanged?: boolean;
}) {
    const hydrated = useHydrated();
    const details = useRef<HTMLDetailsElement>(null);

    // The boxes follow the URL: when it changes (back, forward, a "remove" link), reset them.
    const fromUrl = selectionOf(options);
    const signature = JSON.stringify([fromUrl, location, query, harm]);
    const [state, setState] = useState({
        signature,
        selected: fromUrl,
        location,
        query: query ?? '',
        harm,
    });
    if (state.signature !== signature)
        setState({
            signature,
            selected: fromUrl,
            location,
            query: query ?? '',
            harm,
        });
    // Something differs from the URL (the last search), so there's something to apply.
    const sameSet = (a: string[], b: string[]) =>
        a.length === b.length && a.every((v) => b.includes(v));
    const changed =
        state.location.trim() !== location.trim() ||
        state.query.trim() !== (query ?? '').trim() ||
        !sameSet(state.selected.roles, fromUrl.roles) ||
        !sameSet(state.selected.statuses, fromUrl.statuses) ||
        !sameSet(state.selected.commended, fromUrl.commended) ||
        state.harm[0] !== harm[0] ||
        state.harm[1] !== harm[1];
    // The hint follows what the URL (the last submit) says, not every keystroke.
    const needsState = location.trim() !== '' && !parseLocation(location);

    useEffect(() => {
        if (
            openOnWide &&
            details.current &&
            window.matchMedia('(min-width: 64rem)').matches
        )
            details.current.open = true;
    }, [openOnWide]);

    const toggle = (
        group: CheckGroup,
        value: string,
        input: HTMLInputElement
    ) => {
        const current = state.selected[group];
        const next = input.checked
            ? [...current, value]
            : current.filter((v) => v !== value);
        setState((s) => ({
            ...s,
            selected: { ...s.selected, [group]: next },
        }));
        if (autoSubmit) input.form?.requestSubmit();
    };

    const fieldset = (group: CheckGroup, list: FilterOption[]) => (
        <ul className="flex flex-col">
            {list.map((o) => {
                const id = `${formId}-${params[group]}-${o.value}`;
                return (
                    <li key={o.value}>
                        <label
                            htmlFor={id}
                            className="flex min-h-8 cursor-pointer items-center gap-2.5 rounded-md px-1 py-1 hover:bg-muted"
                        >
                            <input
                                id={id}
                                type="checkbox"
                                form={formId}
                                name={params[group]}
                                value={o.value}
                                checked={state.selected[group].includes(
                                    o.value
                                )}
                                onChange={(e) =>
                                    toggle(group, o.value, e.currentTarget)
                                }
                                className="size-4 shrink-0 accent-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                            />
                            <span className="min-w-0 flex-1">{o.label}</span>
                            <span className="text-sm text-muted-foreground tabular-nums">
                                {o.count}
                                <span className="sr-only">
                                    {o.count === 1 ? ' profile' : ' profiles'}
                                </span>
                            </span>
                        </label>
                    </li>
                );
            })}
        </ul>
    );

    const group = (g: CheckGroup) => {
        const list = options[g];
        if (list.length === 0) return null;
        return (
            <fieldset key={g} className="flex min-w-0 flex-col gap-1">
                <legend className="mb-1 text-sm font-semibold">
                    {LEGENDS[g]}
                </legend>
                {fieldset(g, list)}
            </fieldset>
        );
    };

    const queryId = `${formId}-q`;
    const queryBox = query !== undefined && (
        <div className="flex flex-col gap-1.5 px-1">
            <label htmlFor={queryId} className="text-sm font-semibold">
                Name or keyword
            </label>
            <Input
                // Follows the URL: a new search (back, forward, a "remove" link) resets it.
                id={queryId}
                form={formId}
                name="q"
                type="search"
                autoComplete="off"
                placeholder="Name, department or keyword"
                value={state.query}
                onChange={(e) => {
                    const value = e.currentTarget.value;
                    setState((s) => ({ ...s, query: value }));
                }}
                className="h-10"
            />
        </div>
    );

    // Status is one choice from a dropdown (Jade, 2026-12-20). An old link with several keeps the first.
    const statusId = `${formId}-${params.statuses}`;
    const statusBox = options.statuses.length > 0 && (
        <div className="flex flex-col gap-1.5 px-1">
            <label htmlFor={statusId} className="text-sm font-semibold">
                {LEGENDS.statuses}
            </label>
            <div className="relative">
                <select
                    id={statusId}
                    form={formId}
                    name={params.statuses}
                    value={state.selected.statuses[0] ?? ''}
                    onChange={(e) => {
                        const value = e.currentTarget.value;
                        setState((s) => ({
                            ...s,
                            selected: {
                                ...s.selected,
                                statuses: value ? [value] : [],
                            },
                        }));
                        if (autoSubmit) e.currentTarget.form?.requestSubmit();
                    }}
                    className="h-10 w-full min-w-0 cursor-pointer appearance-none rounded-lg border border-control bg-transparent ps-2.5 pe-9 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring md:text-sm dark:bg-input/30"
                >
                    <option value="">Any status</option>
                    {options.statuses.map((o) => (
                        <option key={o.value} value={o.value}>
                            {o.label} ({o.count})
                        </option>
                    ))}
                </select>
                <ChevronDown
                    aria-hidden
                    className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
            </div>
        </div>
    );

    const locationId = `${formId}-${params.location}`;
    const locationBox = (
        <div className="flex flex-col gap-1.5 px-1">
            <label htmlFor={locationId} className="text-sm font-semibold">
                City or state
            </label>
            {hydrated ? (
                <LocationPicker
                    id={locationId}
                    formId={formId}
                    name={params.location}
                    value={state.location}
                    onChange={(value) =>
                        setState((s) => ({ ...s, location: value }))
                    }
                    submitOnChange={autoSubmit}
                    invalid={needsState}
                    describedBy={needsState ? `${locationId}-hint` : undefined}
                />
            ) : (
                // Without JavaScript the picker can't search, so it's a plain text box.
                <Input
                    id={locationId}
                    form={formId}
                    name={params.location}
                    type="text"
                    autoComplete="off"
                    placeholder="Nashville, TN"
                    defaultValue={location}
                    className="h-10"
                />
            )}
            {needsState && (
                <p
                    id={`${locationId}-hint`}
                    className="text-sm text-destructive"
                >
                    Add a state, like TN
                </p>
            )}
            <p className="text-sm text-muted-foreground">
                Places from{' '}
                <a
                    href="https://www.geonames.org/"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4"
                >
                    GeoNames
                </a>
                .
            </p>
        </div>
    );

    return (
        <details
            ref={details}
            className="group/panel rounded-xl border bg-card"
        >
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-2 font-medium focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                <span>
                    {title}
                    {activeCount > 0 && (
                        <span className="text-muted-foreground">
                            {' '}
                            ({activeCount} chosen)
                        </span>
                    )}
                </span>
                <ChevronDown
                    aria-hidden
                    className="size-5 shrink-0 transition-transform group-open/panel:rotate-180"
                />
            </summary>
            <div className="flex flex-col gap-5 border-t px-3 py-4">
                {queryBox}
                {group('roles')}
                {locationBox}
                {statusBox}
                {SHOW_RECORD_SCORE_PUBLICLY && (
                    <HarmRangeField
                        id={`${formId}-${params.harm}`}
                        formId={formId}
                        value={state.harm}
                        defaultValue={harm}
                        onChange={(range) =>
                            setState((s) => ({ ...s, harm: range }))
                        }
                        hydrated={hydrated}
                    />
                )}
                {group('commended')}
                <div
                    className={
                        applyWhenChanged
                            ? 'flex flex-col items-center gap-2 px-1'
                            : 'flex flex-wrap items-center gap-x-4 gap-y-2 px-1'
                    }
                >
                    {/* With autoSubmit and JavaScript, results already follow the boxes. */}
                    {!(autoSubmit && hydrated) && (
                        <Button
                            type="submit"
                            form={formId}
                            size="lg"
                            // Without JavaScript it's always on; with it, on once something changed.
                            disabled={applyWhenChanged && hydrated && !changed}
                            className={
                                applyWhenChanged ? 'min-h-10 w-full' : undefined
                            }
                        >
                            {submitLabel}
                        </Button>
                    )}
                    {autoSubmit && hydrated && resultsCount !== undefined && (
                        <a
                            href="#results-heading"
                            className="inline-flex min-h-9 items-center rounded-md text-sm underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none lg:hidden"
                        >
                            See {resultsCount}{' '}
                            {resultsCount === 1 ? 'result' : 'results'}
                        </a>
                    )}
                    {activeCount > 0 && (
                        <Link
                            href={resetHref}
                            scroll={false}
                            className="inline-flex min-h-9 items-center rounded-md text-sm underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                        >
                            Reset filters
                        </Link>
                    )}
                </div>
            </div>
        </details>
    );
}
