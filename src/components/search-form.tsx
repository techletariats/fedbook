import Form from 'next/form';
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
    defaultValue = '',
    id,
    keepScroll = false,
    label = 'Search profiles',
    placeholder = 'Name, department or keyword',
}: {
    action?: string;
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
            className="flex gap-2"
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
                className="h-10"
            />
            <Button type="submit" size="lg" className="min-h-10">
                <Search aria-hidden />
                Search
            </Button>
        </Form>
    );
}
