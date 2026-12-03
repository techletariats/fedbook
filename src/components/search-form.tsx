import Form from 'next/form';
import { Search } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';

/** Searches /browse by name, title, department or keyword. Works without JavaScript. */
export function SearchForm({ defaultValue = '' }: { defaultValue?: string }) {
    return (
        <Form action="/browse" role="search" className="flex gap-2">
            <label htmlFor="q" className="sr-only">
                Search profiles
            </label>
            <Input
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
