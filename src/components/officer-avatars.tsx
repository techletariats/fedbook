import Image from 'next/image';

import type { OfficerStanding } from '@/lib/departments';
import { photoSrc } from '@/lib/profiles';
import { SHOW_RECORD_SCORE_PUBLICLY, scoreColor } from '@/lib/record-score';

/**
 * A small overlapping row of a department's officers (photos first, `officerStandings()`), up to
 * `max`, then "+N". Each photo has a ring in its score bar's color (`scoreColor()`: grey neutral,
 * yellow or red for harm, green for commended with no harm) and a label with the name and the bar's
 * words, so color is never the only signal. The ring is left out while the score isn't public.
 */
export function OfficerAvatars({
    standings,
    max = 5,
}: {
    standings: OfficerStanding[];
    max?: number;
}) {
    const shown = standings.slice(0, max);
    const more = standings.length - shown.length;
    return (
        <ul aria-label="Officers" className="flex items-center -space-x-2.5">
            {shown.map(({ profile, score, commendations, label }) => (
                <li
                    key={profile.id}
                    role="img"
                    aria-label={
                        SHOW_RECORD_SCORE_PUBLICLY ? label : profile.name
                    }
                    // The card's color behind each photo separates the overlap; the inner ring
                    // is the score's color.
                    className="relative size-11 shrink-0 rounded-full bg-card p-1"
                >
                    <span
                        className="block size-full overflow-hidden rounded-full bg-muted ring-2 ring-foreground/15"
                        style={
                            SHOW_RECORD_SCORE_PUBLICLY
                                ? {
                                      boxShadow: `0 0 0 2px ${scoreColor(score, 1, commendations > 0)}`,
                                  }
                                : undefined
                        }
                    >
                        <Image
                            src={photoSrc(profile)}
                            alt=""
                            width={36}
                            height={36}
                            sizes="36px"
                            className="size-full object-cover object-[50%_20%]"
                        />
                    </span>
                </li>
            ))}
            {more > 0 && (
                <li className="relative grid size-11 shrink-0 place-items-center rounded-full bg-card p-1">
                    <span className="grid size-full place-items-center rounded-full bg-muted text-xs font-medium tabular-nums ring-1 ring-foreground/15">
                        <span aria-hidden>+{more}</span>
                        <span className="sr-only">and {more} more</span>
                    </span>
                </li>
            )}
        </ul>
    );
}
