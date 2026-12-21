import Form from 'next/form';
import type { ReactNode } from 'react';
import { Search } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';

/**
 * Searches /find (or /find/<role>, from `action`) by name, title, department or keyword. Works without JavaScript. Give it an
 * `id` and the filter checkboxes (FilterPanel) join it through their `form` attribute, so one
 * submit sends the search and the filters together.
 */
export function SearchForm({
    action = '/find',
    children,
    defaultValue = '',
    id,
    keepScroll = false,
    label = 'Search profiles',
    placeholder = 'Name, department or keyword',
}: {
    action?: string;
    /** Extra buttons after Search, such as a Browse all link. On phones they share a row under the field. */
    children?: ReactNode;
    defaultValue?: string;
    id?: string;
    /** On /find, results update in place, so don't jump to the top. */
    keepScroll?: boolean;
    /** The field's label, read by screen readers (it's visually hidden). */
    label?: string;
    placeholder?: string;
}) {
    return (
        <Form
            id={id}
            action={action}
            role="search"
            scroll={!keepScroll}
            className={
                children ? 'flex flex-wrap gap-2 sm:flex-nowrap' : 'flex gap-2'
            }
        >
            <label htmlFor="q" className="sr-only">
                {label}
            </label>
            <Input
                key={defaultValue}
                id="q"
                name="q"
                type="search"
                defaultValue={defaultValue}
                placeholder={placeholder}
                className={children ? 'h-10 basis-full sm:basis-auto' : 'h-10'}
            />
            <Button
                type="submit"
                size="lg"
                className={
                    children ? 'min-h-10 flex-1 sm:flex-none' : 'min-h-10'
                }
            >
                <Search aria-hidden />
                Search
            </Button>
            {children}
        </Form>
    );
}
