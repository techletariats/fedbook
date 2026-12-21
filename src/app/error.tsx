'use client';

import { Button } from '@/components/atoms/button';

/**
 * Shown when Firestore can't be read and there's no earlier copy of the page to serve. Never
 * shows stand-in data: these are real people.
 */
export default function ErrorPage({ reset }: { reset: () => void }) {
    return (
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-4 px-4 py-24 [&>*]:max-w-3xl">
            <h1 className="font-heading text-3xl font-semibold tracking-tight">
                Fedbook can&apos;t load profiles right now
            </h1>
            <p className="text-muted-foreground">
                The database didn&apos;t answer. Nothing is wrong with the
                profiles themselves. Try again in a minute.
            </p>
            <Button onClick={reset}>Try again</Button>
        </div>
    );
}
