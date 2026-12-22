import Image from 'next/image';

import type { OfficerStanding } from '@/lib/departments';
import { photoSrc } from '@/lib/profiles';
import { SHOW_RECORD_SCORE_PUBLICLY, scoreColor } from '@/lib/record-score';

/**
 * A small overlapping row of a department's officers (photos first, `officerStandings()`), up to
 * `max` (4, so the row and its counts fit one line in a third of the page), then "+N". Each 28px
 * photo has a thin ring in its score bar's color (`scoreColor()`: grey neutral, yellow or red for
 * harm, green for commended with no harm), set off from its neighbor by a ring in the card's
 * color, and a label with the name and the bar's words, so color is never the only signal. While
 * the score isn't public the ring is neutral and the label is the name.
 */
export function OfficerAvatars({
    standings,
    max = 4,
}: {
    standings: OfficerStanding[];
    max?: number;
}) {
    const shown = standings.slice(0, max);
    const more = standings.length - shown.length;
    const ring = (color: string) => ({
        boxShadow: `0 0 0 2px ${color}, 0 0 0 4px var(--card)`,
    });
    return (
        // Padded so the outer ring isn't clipped; each photo overlaps the one before it.
        <ul aria-label="Officers" className="flex shrink-0 items-center px-1">
            {shown.map(({ profile, score, commendations, label }) => (
                <li
                    key={profile.id}
                    role="img"
                    aria-label={
                        SHOW_RECORD_SCORE_PUBLICLY ? label : profile.name
                    }
                    className="relative size-7 shrink-0 overflow-hidden rounded-full bg-muted not-first:-ms-0.5"
                    style={ring(
                        SHOW_RECORD_SCORE_PUBLICLY
                            ? scoreColor(score, 1, commendations > 0)
                            : 'var(--border)'
                    )}
                >
                    <Image
                        src={photoSrc(profile)}
                        alt=""
                        width={28}
                        height={28}
                        sizes="28px"
                        className="size-full object-cover object-[50%_20%]"
                    />
                </li>
            ))}
            {more > 0 && (
                <li
                    className="relative -ms-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-muted text-[0.6875rem] font-medium tabular-nums"
                    style={ring('var(--border)')}
                >
                    <span aria-hidden>+{more}</span>
                    <span className="sr-only">and {more} more</span>
                </li>
            )}
        </ul>
    );
}
