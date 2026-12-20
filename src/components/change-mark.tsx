// Highlights for the admin preview of a revision: what's new, changed or removed on a published
// profile. Only the admin review page passes changes to ProfileView, so the public pages never
// render any of this.
import type { ChangeKind } from '@/lib/profile-diff';

const MARK: Record<ChangeKind, string> = {
    added: 'border-emerald-600 bg-emerald-500/10 dark:border-emerald-400',
    changed: 'border-amber-600 bg-amber-500/10 dark:border-amber-400',
    removed: 'border-red-600 bg-red-500/10 dark:border-red-400',
};

const TAG: Record<ChangeKind, string> = {
    added: 'bg-emerald-100 text-emerald-900 ring-emerald-700/30 dark:bg-emerald-950 dark:text-emerald-100 dark:ring-emerald-300/40',
    changed:
        'bg-amber-100 text-amber-900 ring-amber-700/30 dark:bg-amber-950 dark:text-amber-100 dark:ring-amber-300/40',
    removed:
        'bg-red-100 text-red-900 ring-red-700/30 dark:bg-red-950 dark:text-red-100 dark:ring-red-300/40',
};

export const CHANGE_WORDS: Record<ChangeKind, string> = {
    added: 'New',
    changed: 'Changed',
    removed: 'Removed',
};

/**
 * `base` as it is when nothing changed, plus the accent when something did: a left border, a
 * faint background, and struck-through text for what's removed.
 */
export function marked(base: string, kind: ChangeKind | undefined): string {
    if (!kind) return base;
    return [
        base,
        'scroll-mt-24 rounded-md border-s-4 py-2 ps-3 pe-2',
        MARK[kind],
        kind === 'removed' ? '[&_.change-text]:line-through' : '',
    ]
        .filter(Boolean)
        .join(' ');
}

/** The "New", "Changed" or "Removed" label, in words so it doesn't rest on color. */
export function ChangeTag({ kind }: { kind: ChangeKind }) {
    return (
        <span
            className={`inline-flex w-fit shrink-0 items-center rounded-md px-1.5 py-0.5 text-xs font-semibold no-underline ring-1 ring-inset ${TAG[kind]}`}
        >
            {CHANGE_WORDS[kind]}
        </span>
    );
}

/** "Was: …", the old value under a changed one. */
export function Was({
    label,
    children,
}: {
    label?: string;
    children: React.ReactNode;
}) {
    return (
        <p className="text-sm text-muted-foreground">
            {label ? `Was (${label}): ` : 'Was: '}
            <s className="break-words">{children}</s>
        </p>
    );
}

/**
 * A field of the page with its change around it, or the field alone when it didn't change (so
 * the public page's markup stays exactly as it is).
 */
export function Marked({
    kind,
    anchor,
    was,
    children,
}: {
    kind?: ChangeKind;
    anchor?: string;
    was?: React.ReactNode;
    children: React.ReactNode;
}) {
    if (!kind) return children;
    return (
        <div
            id={anchor}
            tabIndex={-1}
            data-change={kind}
            className={marked(
                'flex flex-col gap-1 outline-ring focus-visible:outline-2',
                kind
            )}
        >
            <ChangeTag kind={kind} />
            <div className="change-text flex flex-col gap-1">{children}</div>
            {was}
        </div>
    );
}
