import { cn } from 'cn';

/**
 * The boxes beside a profile (Jade, 2026-12-20: "Can we have them share a component … so their
 * styles match"): Employment, Case status, Documented harm and Commendations. One border, radius,
 * padding and rhythm. `compact` is the small fact boxes (a label over one value); the default is
 * the scoring cards, with a SideCardHeader, then body and a SideCardNote.
 */
export function SideCard({
    labelledBy,
    compact = false,
    className,
    children,
}: {
    /** The id of the card's heading. */
    labelledBy: string;
    compact?: boolean;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <section
            aria-labelledby={labelledBy}
            className={cn(
                'flex flex-col rounded-xl border p-4',
                compact ? 'gap-1' : 'gap-3',
                className
            )}
        >
            {children}
        </section>
    );
}

/** A compact card's heading: a small muted label over its value. */
export function SideCardLabel({
    id,
    children,
}: {
    id: string;
    children: React.ReactNode;
}) {
    return (
        <h2 id={id} className="text-sm font-medium text-muted-foreground">
            {children}
        </h2>
    );
}

/** A compact card's value: "Fired", "Convicted". */
export function SideCardValue({ children }: { children: React.ReactNode }) {
    return <p className="font-heading text-xl font-semibold">{children}</p>;
}

/**
 * A scoring card's title and status row: "Documented harm  ● High · 60 / 100". The status sits
 * beside the title when there's room and wraps under it when there isn't.
 */
export function SideCardHeader({
    id,
    title,
    status,
}: {
    id: string;
    title: string;
    status?: React.ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id={id} className="font-heading text-lg font-semibold">
                {title}
            </h2>
            {status}
        </div>
    );
}

/**
 * The status row: a colored dot (decorative), a word, then a big number and its unit, as in
 * "● High · 60 / 100" or "● Commended · 2 honors". The word always says what the color does.
 */
export function SideCardStatus({
    dot,
    word,
    value,
    unit,
}: {
    dot: React.ReactNode;
    word: string;
    value: number;
    unit: string;
}) {
    return (
        <p className="flex items-center gap-2 font-heading text-3xl font-semibold tabular-nums">
            {dot}
            <span className="text-xl">{word} · </span>
            {value}
            <span className="text-base font-normal text-muted-foreground">
                {' '}
                {unit}
            </span>
        </p>
    );
}

/** A muted note: the explainer under the status, or the card's closing line. */
export function SideCardNote({
    className,
    children,
}: {
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <p className={cn('text-sm text-muted-foreground', className)}>
            {children}
        </p>
    );
}
