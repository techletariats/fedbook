'use client';

import { useRef, useState } from 'react';
import { ChevronsUpDown } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import {
    Command,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/atoms/command';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/atoms/popover';
import { fetchPlaces } from '@/lib/places/client';
import type { Place } from '@/lib/places/types';
import { cn } from 'cn';

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 200;

/**
 * A type-ahead city and state picker (the Communalists pattern: a combobox button that opens a
 * popover with a search box). The choice is a label like "Nashville, Tennessee", kept in a hidden
 * input named `name` that belongs to the form `formId`, so the URL is the same as with a text box.
 * Searching goes through /api/places; the place data never reaches the browser.
 */
export function LocationPicker({
    id,
    formId,
    name,
    value,
    onChange,
    submitOnChange = false,
    invalid = false,
    describedBy,
}: {
    /** The button's id, so a <label htmlFor> names it. */
    id: string;
    formId: string;
    name: string;
    value: string;
    onChange: (value: string) => void;
    /** Submit the form as soon as something is chosen. */
    submitOnChange?: boolean;
    invalid?: boolean;
    describedBy?: string;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [options, setOptions] = useState<Place[]>([]);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const hidden = useRef<HTMLInputElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const request = useRef<AbortController>(undefined);

    const tooShort = query.trim().length < MIN_QUERY_LENGTH;

    const search = (text: string) => {
        setQuery(text);
        clearTimeout(timer.current);
        request.current?.abort();
        if (text.trim().length < MIN_QUERY_LENGTH) {
            setOptions([]);
            setLoading(false);
            setFailed(false);
            return;
        }
        setLoading(true);
        timer.current = setTimeout(() => {
            const controller = new AbortController();
            request.current = controller;
            fetchPlaces(text.trim(), controller.signal)
                .then((places) => {
                    setOptions(places);
                    setFailed(false);
                    setLoading(false);
                })
                .catch((error: unknown) => {
                    if (controller.signal.aborted) return;
                    void error;
                    setFailed(true);
                    setLoading(false);
                });
        }, DEBOUNCE_MS);
    };

    const choose = (label: string) => {
        onChange(label);
        setOpen(false);
        if (submitOnChange && hidden.current) {
            // The hidden input only catches up after a render, so set it for the submit now.
            hidden.current.value = label;
            hidden.current.form?.requestSubmit();
        }
    };

    let status: string | null = null;
    if (tooShort) status = 'Type at least 2 letters.';
    else if (failed) status = "Couldn't search right now. Try again.";
    else if (loading && options.length === 0) status = 'Searching…';
    else if (!loading && options.length === 0) status = 'No matching places.';

    return (
        <>
            <input
                ref={hidden}
                type="hidden"
                form={formId}
                name={name}
                value={value}
            />
            <Popover
                open={open}
                onOpenChange={(next) => {
                    setOpen(next);
                    if (next) search('');
                    else {
                        clearTimeout(timer.current);
                        request.current?.abort();
                    }
                }}
            >
                <PopoverTrigger asChild>
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        aria-invalid={invalid || undefined}
                        aria-describedby={describedBy}
                        className={cn(
                            'h-10 w-full justify-between px-2.5 text-base font-normal md:text-sm',
                            !value && 'text-muted-foreground'
                        )}
                    >
                        <span className="min-w-0 truncate">
                            {value || 'Nashville, TN'}
                        </span>
                        <ChevronsUpDown aria-hidden className="opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    className="w-(--radix-popover-trigger-width) p-0"
                    align="start"
                >
                    {/* Results come from the server, so cmdk's own filtering is off. */}
                    <Command shouldFilter={false}>
                        <CommandInput
                            value={query}
                            onValueChange={search}
                            placeholder="Search for a city or state…"
                            aria-label="Search for a city or state"
                        />
                        <CommandList aria-busy={loading}>
                            {value && (
                                <CommandItem
                                    value="any-location"
                                    onSelect={() => choose('')}
                                >
                                    Any location
                                </CommandItem>
                            )}
                            {status && (
                                <p
                                    role="status"
                                    className="px-3 py-6 text-center text-sm text-muted-foreground"
                                >
                                    {status}
                                </p>
                            )}
                            {!tooShort &&
                                options.map((option) => (
                                    <CommandItem
                                        key={option.label}
                                        value={option.label}
                                        data-checked={
                                            option.label === value || undefined
                                        }
                                        onSelect={() => choose(option.label)}
                                    >
                                        {option.label}
                                    </CommandItem>
                                ))}
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
        </>
    );
}
