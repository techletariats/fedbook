import Link from 'next/link';

export default function NotFound() {
    return (
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-24 [&>*]:max-w-3xl">
            <h1 className="font-heading text-3xl font-semibold tracking-tight">
                Page not found
            </h1>
            <p className="text-muted-foreground">
                This profile or page doesn&apos;t exist, or it has moved.
            </p>
            <p>
                <Link href="/find" className="underline underline-offset-4">
                    Find a profile
                </Link>
            </p>
        </div>
    );
}
