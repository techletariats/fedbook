import Form from 'next/form';
import { Search } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';

/**
 * Searches /browse by name, title, department or keyword. Works without JavaScript. Give it an
 * `id` and the filter checkboxes (FilterPanel) join it through their `form` attribute, so one
 * submit sends the search and the filters together.
 */
export function SearchForm({
    defaultValue = '',
    id,
    keepScroll = false,
}: {
    defaultValue?: string;
    id?: string;
    /** On /browse, results update in place, so don't jump to the top. */
    keepScroll?: boolean;
}) {
    return (
        <Form
            id={id}
            action="/browse"
            role="search"
            scroll={!keepScroll}
            className="flex gap-2"
        >
            <label htmlFor="q" className="sr-only">
                Search profiles
            </label>
            <Input
                key={defaultValue}
                id="q"
                name="q"
                type="search"
                defaultValue={defaultValue}
                placeholder="Name, department or keyword"
                className="h-10"
            />
            <Button type="submit" size="lg" className="min-h-10">
                <Search aria-hidden />
                Search
            </Button>
        </Form>
    );
}
