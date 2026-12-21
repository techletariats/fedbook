'use client';

import { Input } from '@/components/atoms/input';
import {
    HARM_PARAMS,
    HARM_STEP,
    isFullHarm,
    harmToParam,
    type HarmRange,
} from '@/lib/filters';
import { MAX_SCORE, SCORE_SHORT_LABEL, scoreBand } from '@/lib/record-score';

import styles from './harm-range.module.css';

/** "60, High": what a screen reader hears for a thumb. */
const valueText = (n: number) => `${n}, ${scoreBand(n)}`;

/**
 * The harm level filter (Jade, 2026-12-20): a range on the public Documented harm score, 0-100 in
 * steps of 5. With JavaScript it's a dual-thumb slider (two native range inputs on one track) and
 * the form sends one ?harm=MIN-MAX, left out at 0-100. Without it (`hydrated` false), the sliders
 * can't show their numbers as they move, so it's two number boxes sent as ?harmMin=&harmMax=,
 * which parseFilters() reads too. The current range always shows as text.
 */
export function HarmRangeField({
    id,
    formId,
    value,
    defaultValue,
    onChange,
    hydrated,
}: {
    id: string;
    formId: string;
    /** The range shown now. */
    value: HarmRange;
    /** The range in the URL, for the no-JavaScript boxes. */
    defaultValue: HarmRange;
    onChange: (range: HarmRange) => void;
    hydrated: boolean;
}) {
    const [min, max] = value;
    const pct = (n: number) => (n / MAX_SCORE) * 100;
    const outputId = `${id}-value`;
    const hintId = `${id}-hint`;
    // Without JavaScript the text can't follow the boxes, so it says what the URL asks for.
    const shown = hydrated ? value : defaultValue;

    return (
        <fieldset className="flex min-w-0 flex-col gap-1.5 px-1">
            {/* "Harm level 10–60": the group's name says the current range. */}
            <legend className="flex w-full items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold">{SCORE_SHORT_LABEL}</span>
                {/* A space, so the name reads "Harm level 10–60", not "Harm level10–60". */}{' '}
                <output
                    id={outputId}
                    htmlFor={`${id}-min ${id}-max`}
                    className="tabular-nums"
                >
                    {shown[0] === shown[1]
                        ? shown[0]
                        : `${shown[0]}–${shown[1]}`}
                </output>
            </legend>
            {hydrated ? (
                <>
                    <div className={styles.slider}>
                        <span aria-hidden className={styles.track} />
                        <span
                            aria-hidden
                            className={styles.fill}
                            // Inside the track's 10px insets, so it meets the thumbs' centres.
                            style={{
                                left: `calc(0.625rem + (100% - 1.25rem) * ${pct(min) / 100})`,
                                right: `calc(0.625rem + (100% - 1.25rem) * ${(100 - pct(max)) / 100})`,
                            }}
                        />
                        <input
                            id={`${id}-min`}
                            type="range"
                            min={0}
                            max={MAX_SCORE}
                            step={HARM_STEP}
                            value={min}
                            aria-label={`Minimum ${SCORE_SHORT_LABEL.toLowerCase()}`}
                            aria-valuetext={valueText(min)}
                            aria-describedby={hintId}
                            onChange={(e) =>
                                onChange([
                                    Math.min(
                                        Number(e.currentTarget.value),
                                        max
                                    ),
                                    max,
                                ])
                            }
                            className={styles.input}
                        />
                        <input
                            id={`${id}-max`}
                            type="range"
                            min={0}
                            max={MAX_SCORE}
                            step={HARM_STEP}
                            value={max}
                            aria-label={`Maximum ${SCORE_SHORT_LABEL.toLowerCase()}`}
                            aria-valuetext={valueText(max)}
                            aria-describedby={hintId}
                            onChange={(e) =>
                                onChange([
                                    min,
                                    Math.max(
                                        Number(e.currentTarget.value),
                                        min
                                    ),
                                ])
                            }
                            className={styles.input}
                        />
                    </div>
                    <div
                        aria-hidden
                        className="-mt-1 flex justify-between px-1 text-xs text-muted-foreground tabular-nums"
                    >
                        <span>0</span>
                        <span>{MAX_SCORE}</span>
                    </div>
                    {/* One ?harm=MIN-MAX; disabled (not sent) at the full scale. */}
                    <input
                        type="hidden"
                        form={formId}
                        name="harm"
                        value={harmToParam(value)}
                        disabled={isFullHarm(value)}
                    />
                </>
            ) : (
                <div className="grid grid-cols-2 gap-2">
                    {(['min', 'max'] as const).map((end, i) => (
                        <label
                            key={end}
                            htmlFor={`${id}-${end}`}
                            className="flex flex-col gap-1 text-sm"
                        >
                            {end === 'min' ? 'From' : 'To'}
                            <span className="sr-only">
                                {' '}
                                ({end === 'min' ? 'minimum' : 'maximum'}{' '}
                                {SCORE_SHORT_LABEL.toLowerCase()})
                            </span>
                            <Input
                                id={`${id}-${end}`}
                                form={formId}
                                name={HARM_PARAMS[end]}
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={MAX_SCORE}
                                step={HARM_STEP}
                                defaultValue={defaultValue[i]}
                                aria-describedby={hintId}
                                className="h-10 tabular-nums"
                            />
                        </label>
                    ))}
                </div>
            )}
            <p id={hintId} className="text-sm text-muted-foreground">
                The Documented harm score, 0 to {MAX_SCORE}, in steps of{' '}
                {HARM_STEP}.
            </p>
        </fieldset>
    );
}
