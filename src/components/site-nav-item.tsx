import type { ReactNode } from 'react';
import Link from 'next/link';
import { cn } from 'cn';

import { buttonVariants } from '@/components/atoms/button';

/**
 * One header link, a quiet ghost button: muted until hovered, filled when it's the current section
 * (aria-current="page"). With an icon, the label hides below 400px so the header fits on one line.
 */
export function NavItem({
    href,
    current,
    icon,
    children,
}: {
    href: string;
    current: boolean;
    icon?: ReactNode;
    children: string;
}) {
    return (
        <Link
            href={href}
            aria-current={current ? 'page' : undefined}
            aria-label={icon ? children : undefined}
            className={cn(
                buttonVariants({ variant: 'ghost', size: 'sm' }),
                'min-h-8 px-2 text-sm text-muted-foreground sm:px-2.5',
                'aria-[current=page]:bg-muted aria-[current=page]:text-foreground',
                icon && 'px-2 min-[400px]:px-2.5'
            )}
        >
            {icon}
            {icon ? (
                <span className="hidden min-[400px]:inline">{children}</span>
            ) : (
                children
            )}
        </Link>
    );
}
