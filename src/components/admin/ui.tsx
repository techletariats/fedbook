'use client';

// Small pieces the admin pages share: labeled fields, the status badge, notices and a button that
// asks for confirmation first. Styled with the site's atoms and tokens.
import { useId, useState, type ReactNode } from 'react';
import { AlertDialog } from 'radix-ui';
import { cn } from 'cn';

import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { PUBLISH_STATUSES, type PublishStatus } from '@/lib/publication';

const controlClass =
    'w-full min-w-0 rounded-lg border border-control bg-transparent px-2.5 py-1.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30';

interface FieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    hint?: string;
    required?: boolean;
    className?: string;
}

function Labeled({
    id,
    label,
    hint,
    required,
    className,
    children,
}: {
    id: string;
    label: string;
    hint?: string;
    required?: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
            <label htmlFor={id} className="text-sm font-medium">
                {label}
                {required && (
                    <span className="text-muted-foreground"> (required)</span>
                )}
            </label>
            {children}
            {hint && (
                <p id={`${id}-hint`} className="text-xs text-muted-foreground">
                    {hint}
                </p>
            )}
        </div>
    );
}

export function TextField({
    label,
    value,
    onChange,
    hint,
    required,
    className,
    type = 'text',
    readOnly,
    autoComplete,
}: FieldProps & {
    type?: 'text' | 'url' | 'date' | 'email' | 'password' | 'search';
    readOnly?: boolean;
    autoComplete?: string;
}) {
    const id = useId();
    return (
        <Labeled {...{ id, label, hint, required, className }}>
            <Input
                id={id}
                type={type}
                value={value}
                readOnly={readOnly}
                required={required}
                autoComplete={autoComplete ?? 'off'}
                aria-describedby={hint ? `${id}-hint` : undefined}
                onChange={(e) => onChange(e.target.value)}
                className={cn('h-10 md:h-9', readOnly && 'bg-muted/50')}
            />
        </Labeled>
    );
}

export function TextAreaField({
    label,
    value,
    onChange,
    hint,
    required,
    className,
    rows = 3,
    mono,
}: FieldProps & { rows?: number; mono?: boolean }) {
    const id = useId();
    return (
        <Labeled {...{ id, label, hint, required, className }}>
            <textarea
                id={id}
                rows={rows}
                value={value}
                required={required}
                aria-describedby={hint ? `${id}-hint` : undefined}
                onChange={(e) => onChange(e.target.value)}
                className={cn(
                    controlClass,
                    mono && 'font-mono text-xs md:text-xs'
                )}
            />
        </Labeled>
    );
}

export function SelectField({
    label,
    value,
    onChange,
    hint,
    required,
    className,
    options,
}: FieldProps & { options: { value: string; label: string }[] }) {
    const id = useId();
    return (
        <Labeled {...{ id, label, hint, required, className }}>
            <select
                id={id}
                value={value}
                required={required}
                aria-describedby={hint ? `${id}-hint` : undefined}
                onChange={(e) => onChange(e.target.value)}
                className={cn(controlClass, 'h-10 md:h-9')}
            >
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
        </Labeled>
    );
}

const badgeClass: Record<PublishStatus, string> = {
    draft: 'bg-amber-100 text-amber-900 ring-amber-600/30 dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-400/30',
    published:
        'bg-emerald-100 text-emerald-900 ring-emerald-600/30 dark:bg-emerald-400/15 dark:text-emerald-200 dark:ring-emerald-400/30',
    rejected: 'bg-muted text-muted-foreground ring-foreground/15',
};

export function StatusBadge({
    status,
    label,
}: {
    status: PublishStatus;
    label?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset',
                badgeClass[status]
            )}
        >
            {label ?? PUBLISH_STATUSES[status]}
        </span>
    );
}

export function Notice({
    tone = 'info',
    title,
    children,
    id,
    tabIndex,
}: {
    tone?: 'info' | 'error' | 'success' | 'warning';
    title?: string;
    children: ReactNode;
    id?: string;
    tabIndex?: number;
}) {
    return (
        <div
            id={id}
            tabIndex={tabIndex}
            role={tone === 'error' ? 'alert' : 'status'}
            className={cn(
                'rounded-xl p-3 text-sm ring-1 outline-none ring-inset focus-visible:ring-3 focus-visible:ring-ring',
                tone === 'error' &&
                    'bg-destructive/10 text-foreground ring-destructive/30',
                tone === 'success' &&
                    'bg-emerald-50 ring-emerald-600/20 dark:bg-emerald-400/10 dark:ring-emerald-400/20',
                tone === 'warning' &&
                    'bg-amber-50 ring-amber-600/25 dark:bg-amber-400/10 dark:ring-amber-400/25',
                tone === 'info' && 'bg-muted/50 ring-foreground/10'
            )}
        >
            {title && <p className="font-medium">{title}</p>}
            <div className={cn(title && 'mt-1')}>{children}</div>
        </div>
    );
}

/** A button that opens a confirmation first. `onConfirm` runs only after "yes". */
export function ConfirmButton({
    label,
    title,
    description,
    confirmLabel,
    destructive,
    variant,
    disabled,
    onConfirm,
}: {
    label: string;
    title: string;
    description: ReactNode;
    confirmLabel: string;
    destructive?: boolean;
    variant?: 'default' | 'outline' | 'destructive' | 'secondary';
    disabled?: boolean;
    onConfirm: () => Promise<void> | void;
}) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    return (
        <AlertDialog.Root open={open} onOpenChange={(o) => !busy && setOpen(o)}>
            <AlertDialog.Trigger asChild>
                <Button
                    size="lg"
                    variant={
                        variant ?? (destructive ? 'destructive' : 'default')
                    }
                    disabled={disabled}
                    className="min-h-10"
                >
                    {label}
                </Button>
            </AlertDialog.Trigger>
            <AlertDialog.Portal>
                <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
                <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-xl bg-background p-5 shadow-lg ring-1 ring-foreground/10 focus:outline-none">
                    <AlertDialog.Title className="font-heading text-lg font-semibold">
                        {title}
                    </AlertDialog.Title>
                    <AlertDialog.Description asChild>
                        <div className="text-sm text-muted-foreground">
                            {description}
                        </div>
                    </AlertDialog.Description>
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <AlertDialog.Cancel asChild>
                            <Button
                                variant="outline"
                                size="lg"
                                className="min-h-10"
                                disabled={busy}
                            >
                                Cancel
                            </Button>
                        </AlertDialog.Cancel>
                        <Button
                            size="lg"
                            className="min-h-10"
                            variant={destructive ? 'destructive' : 'default'}
                            disabled={busy}
                            onClick={async () => {
                                setBusy(true);
                                try {
                                    await onConfirm();
                                } finally {
                                    setBusy(false);
                                    setOpen(false);
                                }
                            }}
                        >
                            {busy ? 'Working…' : confirmLabel}
                        </Button>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}

/** "2026-12-20T15:04:05.000Z" → "Dec 20, 2026", in the reader's time zone. */
export function formatWhen(iso: string | undefined): string {
    if (!iso) return '';
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
        ? iso
        : d.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
          });
}
