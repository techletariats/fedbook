'use client';

// Edits every field of a profile: the basics, summary, employment, case status, details, events, sources and
// media. Saving runs the same checks as the draft script (validateProfile), so nothing is stored
// that the site's rules for real people would refuse. "Edit as JSON" covers anything unusual.
import { useRef, useState, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import {
    EVENT_TYPES,
    MEDIA_TYPES,
    PHOTO_LICENSES,
    ROLES,
    CASE_STATUSES,
    EMPLOYED,
    CONFIRMATIONS,
    EVENT_KINDS,
    HARMS,
    POSITIONS,
    SEPARATIONS,
    STATES,
    isIncident,
    isRole,
    validateProfile,
    type ProfileRecord,
} from '@/lib/profile-data';
import { HEADSHOT_PREFIX, MEDIA_PREFIX } from '@/lib/photos';
import { PhotoUpload } from './photo-upload';
import { Notice, SelectField, TextAreaField, TextField } from './ui';

type Str<T> = { [K in keyof T]: string };

interface MediaForm {
    type: string;
    url: string;
    file: string;
    title: string;
    date: string;
    source: string;
    credit: string;
    license: string;
    licenseUrl: string;
    alt: string;
    text: string;
}

interface Form {
    id: string;
    role: string;
    name: string;
    position: string;
    department: string;
    departmentUrl: string;
    state: string;
    city: string;
    district: string;
    districtUrl: string;
    added: string;
    image: string;
    keywords: string;
    summary: { text: string; url: string; source: string };
    employment: {
        employed: string;
        separation: string;
        date: string;
        url: string;
    };
    caseStatus: { value: string; date: string; url: string };
    details: { label: string; value: string }[];
    events: Str<{
        date: 0;
        type: 0;
        description: 0;
        url: 0;
        amount: 0;
        harm: 0;
        kind: 0;
        confirmation: 0;
        incident: 0;
    }>[];
    sources: { url: string; title: string; date: string }[];
    media: MediaForm[];
}

const blankMedia: MediaForm = {
    type: 'article',
    url: '',
    file: '',
    title: '',
    date: '',
    source: '',
    credit: '',
    license: '',
    licenseUrl: '',
    alt: '',
    text: '',
};

export function toForm(p: ProfileRecord): Form {
    return {
        id: p.id,
        role: p.role,
        name: p.name,
        position: p.position,
        department: p.department,
        departmentUrl: p.departmentUrl,
        state: p.state,
        city: p.city,
        district: p.district,
        districtUrl: p.districtUrl,
        added: p.added ?? '',
        image: p.image,
        keywords: p.keywords.join('; '),
        summary: p.summary ?? { text: '', url: '', source: '' },
        employment: {
            employed: p.employment?.employed ?? 'unknown',
            separation: p.employment?.separation ?? '',
            date: p.employment?.date ?? '',
            url: p.employment?.url ?? '',
        },
        caseStatus: p.caseStatus ?? { value: '', date: '', url: '' },
        details: p.details.map((d) => ({ ...d })),
        events: p.events.map((e) => ({
            date: e.date,
            type: e.type,
            description: e.description,
            url: e.url,
            amount: e.amount === undefined ? '' : String(e.amount),
            harm: e.harm ?? '',
            kind: e.kind ?? '',
            confirmation: e.confirmation ?? '',
            incident: e.incident ?? '',
        })),
        sources: p.sources.map((s) => ({ ...s })),
        media: p.media.map((m) => ({ ...blankMedia, ...m })),
    };
}

const MEDIA_FIELDS: Record<string, (keyof MediaForm)[]> = {
    photo: [
        'file',
        'url',
        'alt',
        'title',
        'date',
        'source',
        'credit',
        'license',
        'licenseUrl',
    ],
    youtube: ['url', 'title', 'date', 'source'],
    article: ['url', 'title', 'date', 'source'],
    tweet: ['url', 'source', 'date', 'text', 'title'],
};

/** The form back to a profile-shaped object, for validateProfile to check. */
export function fromForm(f: Form): Record<string, unknown> {
    const anyOf = (o: object) => Object.values(o).some((v) => String(v).trim());
    return {
        id: f.id,
        role: f.role,
        name: f.name,
        position: f.position,
        department: f.department,
        departmentUrl: f.departmentUrl,
        state: f.state,
        city: f.city,
        district: f.district,
        districtUrl: f.districtUrl,
        added: f.added,
        image: f.image,
        keywords: f.keywords.split(/[;\n]/),
        ...(anyOf(f.summary) ? { summary: f.summary } : {}),
        // Empty parts are left out, so "unknown" with nothing else stays plain.
        employment: Object.fromEntries(
            Object.entries(f.employment).filter(([, v]) => v.trim())
        ),
        ...(anyOf(f.caseStatus) ? { caseStatus: f.caseStatus } : {}),
        details: f.details,
        events: f.events.map(
            ({ amount, harm, kind, confirmation, incident, ...e }) => ({
                ...e,
                ...(amount.trim() ? { amount } : {}),
                ...(harm ? { harm } : {}),
                ...(kind ? { kind } : {}),
                ...(confirmation ? { confirmation } : {}),
                ...(incident ? { incident } : {}),
            })
        ),
        sources: f.sources,
        media: f.media.map((m) =>
            Object.fromEntries([
                ['type', m.type],
                ...(MEDIA_FIELDS[m.type] ?? []).map((k) => [k, m[k]]),
            ])
        ),
    };
}

const options = (o: Record<string, string>, blank?: string) => [
    ...(blank !== undefined ? [{ value: '', label: blank }] : []),
    ...Object.entries(o).map(([value, label]) => ({ value, label })),
];
/**
 * The profile's incidents, for an outcome's "Linked incident", by date (the link's value). A
 * link the form no longer matches stays listed, so the checks can say what's wrong.
 */
export function incidentOptions(
    events: {
        date: string;
        type: string;
        harm: string;
        kind: string;
        description: string;
    }[],
    current: string
) {
    const listed = events
        .filter((e) => isIncident(e) && e.date)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((e) => ({
            value: e.date,
            label: `${e.date}: ${e.description.length > 60 ? `${e.description.slice(0, 60)}…` : e.description}`,
        }));
    return [
        { value: '', label: 'Not linked' },
        ...listed,
        ...(current && !listed.some((o) => o.value === current)
            ? [
                  {
                      value: current,
                      label: `${current}: no incident on that date`,
                  },
              ]
            : []),
    ];
}

const roleOptions = Object.entries(ROLES).map(([value, r]) => ({
    value,
    label: r.label,
}));
const stateOptions = [
    { value: '', label: 'None' },
    ...Object.entries(STATES).map(([value, label]) => ({
        value,
        label: `${label} (${value})`,
    })),
];
const licenseOptions = [
    { value: '', label: 'Choose a license' },
    ...Object.entries(PHOTO_LICENSES).map(([value, l]) => ({
        value,
        label: l.label,
    })),
];

function Group({
    legend,
    children,
    description,
}: {
    legend: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <fieldset className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <legend className="float-left w-full font-heading text-base font-semibold">
                {legend}
            </legend>
            {description && (
                <p className="-mt-2 text-sm text-muted-foreground">
                    {description}
                </p>
            )}
            {children}
        </fieldset>
    );
}

const grid = 'grid gap-4 sm:grid-cols-2';

/** A list of items with Add and Remove. */
function Repeat<T>({
    items,
    onChange,
    blank,
    noun,
    render,
}: {
    items: T[];
    onChange: (items: T[]) => void;
    blank: T;
    noun: string;
    render: (item: T, update: (patch: Partial<T>) => void) => ReactNode;
}) {
    const listRef = useRef<HTMLOListElement>(null);
    return (
        <div className="flex flex-col gap-3">
            {items.length > 0 && (
                <ol ref={listRef} className="flex flex-col gap-3">
                    {items.map((item, i) => (
                        <li
                            key={i}
                            className="flex flex-col gap-3 rounded-lg border p-3"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-medium">
                                    {noun} {i + 1}
                                </span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="lg"
                                    className="min-h-10"
                                    onClick={() =>
                                        onChange(
                                            items.filter((_, j) => j !== i)
                                        )
                                    }
                                >
                                    <Trash2 aria-hidden />
                                    Remove
                                    <span className="sr-only">
                                        {' '}
                                        {noun.toLowerCase()} {i + 1}
                                    </span>
                                </Button>
                            </div>
                            {render(item, (patch) =>
                                onChange(
                                    items.map((x, j) =>
                                        j === i ? { ...x, ...patch } : x
                                    )
                                )
                            )}
                        </li>
                    ))}
                </ol>
            )}
            <div>
                <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="min-h-10"
                    onClick={() => {
                        onChange([...items, { ...blank }]);
                        // Move focus to the new item's first field.
                        requestAnimationFrame(() =>
                            listRef.current?.lastElementChild
                                ?.querySelector<HTMLElement>(
                                    'input, select, textarea'
                                )
                                ?.focus()
                        );
                    }}
                >
                    <Plus aria-hidden />
                    Add {noun.toLowerCase()}
                </Button>
            </div>
        </div>
    );
}

export function ProfileEditor({
    profile,
    departments,
    onSave,
    onCancel,
    saveLabel,
}: {
    profile: ProfileRecord;
    /** Known department names, offered as suggestions. */
    departments: string[];
    onSave: (profile: ProfileRecord) => Promise<void>;
    onCancel: () => void;
    saveLabel: string;
}) {
    const [form, setForm] = useState<Form>(() => toForm(profile));
    const [mode, setMode] = useState<'form' | 'json'>('form');
    const [json, setJson] = useState('');
    const [errors, setErrors] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const errorRef = useRef<HTMLDivElement>(null);
    const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

    function showErrors(list: string[]) {
        setErrors(list);
        requestAnimationFrame(() => errorRef.current?.focus());
    }

    function current(): unknown | null {
        if (mode === 'form') return fromForm(form);
        try {
            return JSON.parse(json);
        } catch (e) {
            showErrors([`The JSON doesn’t parse: ${(e as Error).message}`]);
            return null;
        }
    }

    function switchMode(next: 'form' | 'json') {
        if (next === mode) return;
        if (next === 'json') {
            const checked = validateProfile(fromForm(form));
            setJson(JSON.stringify(checked.profile ?? fromForm(form), null, 4));
            setErrors([]);
            setMode('json');
            return;
        }
        const input = current();
        if (input === null) return;
        const checked = validateProfile(input);
        if (!checked.profile) return showErrors(checked.errors);
        if (checked.profile.id !== profile.id)
            return showErrors(['The id can’t change here.']);
        setForm(toForm(checked.profile));
        setErrors([]);
        setMode('form');
    }

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        const input = current();
        if (input === null) return;
        const checked = validateProfile(input);
        if (!checked.profile) return showErrors(checked.errors);
        if (checked.profile.id !== profile.id)
            return showErrors([
                `The id can’t change (it’s the page address). Keep "${profile.id}".`,
            ]);
        setBusy(true);
        try {
            await onSave(checked.profile);
        } catch (e) {
            showErrors([e instanceof Error ? e.message : String(e)]);
        } finally {
            setBusy(false);
        }
    }

    const listId = `departments-${profile.id}`;
    const positionList = `positions-${profile.id}`;
    // The role's positions first, then the rest.
    const positionOptions = [
        ...new Set([
            ...(isRole(form.role) ? POSITIONS[form.role] : []),
            ...Object.values(POSITIONS).flat(),
        ]),
    ];

    return (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <div
                role="group"
                aria-label="Editor"
                className="flex gap-1 self-start rounded-lg bg-muted p-1"
            >
                {(['form', 'json'] as const).map((m) => (
                    <Button
                        key={m}
                        type="button"
                        variant={mode === m ? 'outline' : 'ghost'}
                        size="lg"
                        className="min-h-9"
                        aria-pressed={mode === m}
                        onClick={() => switchMode(m)}
                    >
                        {m === 'form' ? 'Form' : 'Edit as JSON'}
                    </Button>
                ))}
            </div>

            {errors.length > 0 && (
                <div ref={errorRef} tabIndex={-1} className="outline-none">
                    <Notice
                        tone="error"
                        title={`Fix ${errors.length === 1 ? 'this' : `these ${errors.length}`} before saving`}
                    >
                        <ul className="list-disc ps-5">
                            {errors.map((e) => (
                                <li key={e}>{e}</li>
                            ))}
                        </ul>
                    </Notice>
                </div>
            )}

            {mode === 'json' ? (
                <TextAreaField
                    label="Profile as JSON"
                    value={json}
                    onChange={setJson}
                    rows={24}
                    mono
                    hint="The same checks run when you save."
                />
            ) : (
                <>
                    <Group legend="Basics">
                        <div className={grid}>
                            <TextField
                                label="Id"
                                value={form.id}
                                onChange={() => {}}
                                readOnly
                                hint="The page address. It can’t change."
                            />
                            <SelectField
                                label="Role"
                                value={form.role}
                                onChange={(role) => set({ role })}
                                options={roleOptions}
                                required
                            />
                            <TextField
                                label="Name"
                                value={form.name}
                                onChange={(name) => set({ name })}
                                required
                            />
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <label
                                    htmlFor={`${positionList}-input`}
                                    className="text-sm font-medium"
                                >
                                    Position
                                    <span className="text-muted-foreground">
                                        {' '}
                                        (required)
                                    </span>
                                </label>
                                <input
                                    id={`${positionList}-input`}
                                    list={positionList}
                                    value={form.position}
                                    onChange={(e) =>
                                        set({ position: e.target.value })
                                    }
                                    autoComplete="off"
                                    aria-describedby={`${positionList}-hint`}
                                    className="h-10 w-full min-w-0 rounded-lg border border-control bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring md:h-9 md:text-sm dark:bg-input/30"
                                />
                                <datalist id={positionList}>
                                    {positionOptions.map((d) => (
                                        <option key={d} value={d} />
                                    ))}
                                </datalist>
                                <p
                                    id={`${positionList}-hint`}
                                    className="text-xs text-muted-foreground"
                                >
                                    The rank or office only, like Sergeant or
                                    Governor. No “Former”: Employment says that.
                                </p>
                            </div>
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <label
                                    htmlFor={`${listId}-input`}
                                    className="text-sm font-medium"
                                >
                                    Department
                                    <span className="text-muted-foreground">
                                        {' '}
                                        (required)
                                    </span>
                                </label>
                                <input
                                    id={`${listId}-input`}
                                    list={listId}
                                    value={form.department}
                                    onChange={(e) =>
                                        set({ department: e.target.value })
                                    }
                                    aria-describedby={`${listId}-hint`}
                                    className="h-10 w-full min-w-0 rounded-lg border border-control bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring md:h-9 md:text-sm dark:bg-input/30"
                                />
                                <datalist id={listId}>
                                    {departments.map((d) => (
                                        <option key={d} value={d} />
                                    ))}
                                </datalist>
                                <p
                                    id={`${listId}-hint`}
                                    className="text-xs text-muted-foreground"
                                >
                                    At the time of what they’re known for. Spell
                                    it as other profiles do.
                                </p>
                            </div>
                            <TextField
                                label="Department website"
                                type="url"
                                value={form.departmentUrl}
                                onChange={(departmentUrl) =>
                                    set({ departmentUrl })
                                }
                            />
                            <SelectField
                                label="State"
                                value={form.state}
                                onChange={(state) => set({ state })}
                                options={stateOptions}
                            />
                            <TextField
                                label="City or county"
                                value={form.city}
                                onChange={(city) => set({ city })}
                            />
                            <TextField
                                label="District, precinct or unit"
                                value={form.district}
                                onChange={(district) => set({ district })}
                                hint="Only when a source states it"
                            />
                            <TextField
                                label="District source"
                                type="url"
                                value={form.districtUrl}
                                onChange={(districtUrl) => set({ districtUrl })}
                            />
                            <TextField
                                label="Added"
                                type="date"
                                value={form.added}
                                onChange={(added) => set({ added })}
                                hint="The day the profile joined Fedbook"
                                required
                            />
                            <PhotoUpload
                                label="Headshot file"
                                noun="headshot"
                                value={form.image}
                                onChange={(image) => set({ image })}
                                prefix={HEADSHOT_PREFIX}
                                profileId={form.id}
                                hint="JPEG, PNG or WebP, 600 KB at most. Credit it in Documentation/Headshot Credits. Empty for none"
                            />
                        </div>
                        <TextField
                            label="Keywords"
                            value={form.keywords}
                            onChange={(keywords) => set({ keywords })}
                            hint="Separated by semicolons: Breonna Taylor; Shooting"
                        />
                    </Group>

                    <Group
                        legend="Summary"
                        description="Two or three neutral sentences, with the source they come from."
                    >
                        <TextAreaField
                            label="Summary"
                            value={form.summary.text}
                            onChange={(text) =>
                                set({ summary: { ...form.summary, text } })
                            }
                        />
                        <div className={grid}>
                            <TextField
                                label="Summary source link"
                                type="url"
                                value={form.summary.url}
                                onChange={(url) =>
                                    set({ summary: { ...form.summary, url } })
                                }
                            />
                            <TextField
                                label="Source name"
                                value={form.summary.source}
                                onChange={(source) =>
                                    set({
                                        summary: { ...form.summary, source },
                                    })
                                }
                                hint="Like Wikipedia. Defaults to the site’s address"
                            />
                        </div>
                    </Group>

                    <Group
                        legend="Employment"
                        description="Whether they still hold the job. How they left needs its source."
                    >
                        <div className={grid}>
                            <SelectField
                                label="Employed"
                                value={form.employment.employed}
                                onChange={(employed) =>
                                    set({
                                        employment: {
                                            ...form.employment,
                                            employed,
                                            separation:
                                                employed === 'no'
                                                    ? form.employment.separation
                                                    : '',
                                        },
                                    })
                                }
                                options={options(EMPLOYED)}
                            />
                            <SelectField
                                label="How they left"
                                value={form.employment.separation}
                                onChange={(separation) =>
                                    set({
                                        employment: {
                                            ...form.employment,
                                            separation,
                                            employed: separation
                                                ? 'no'
                                                : form.employment.employed,
                                        },
                                    })
                                }
                                options={options(SEPARATIONS, 'Not given')}
                                hint="Only when they’re not employed"
                            />
                            <TextField
                                label="As of"
                                type="date"
                                value={form.employment.date}
                                onChange={(date) =>
                                    set({
                                        employment: {
                                            ...form.employment,
                                            date,
                                        },
                                    })
                                }
                            />
                            <TextField
                                label="Employment source link"
                                type="url"
                                value={form.employment.url}
                                onChange={(url) =>
                                    set({
                                        employment: { ...form.employment, url },
                                    })
                                }
                                hint="Required with how they left"
                            />
                        </div>
                    </Group>

                    <Group
                        legend="Case status"
                        description="Where the legal case stands, as of a date, with its source. Leave empty when unknown."
                    >
                        <div className="grid gap-4 sm:grid-cols-3">
                            <SelectField
                                label="Case status"
                                value={form.caseStatus.value}
                                onChange={(value) =>
                                    set({
                                        caseStatus: {
                                            ...form.caseStatus,
                                            value,
                                        },
                                    })
                                }
                                options={options(CASE_STATUSES, 'Unknown')}
                            />
                            <TextField
                                label="As of"
                                type="date"
                                value={form.caseStatus.date}
                                onChange={(date) =>
                                    set({
                                        caseStatus: {
                                            ...form.caseStatus,
                                            date,
                                        },
                                    })
                                }
                            />
                            <TextField
                                label="Case status source link"
                                type="url"
                                value={form.caseStatus.url}
                                onChange={(url) =>
                                    set({
                                        caseStatus: { ...form.caseStatus, url },
                                    })
                                }
                            />
                        </div>
                    </Group>

                    <Group
                        legend="Details"
                        description="Role-specific facts, like a judge's selection or a politician's party."
                    >
                        <Repeat
                            items={form.details}
                            onChange={(details) => set({ details })}
                            blank={{ label: '', value: '' }}
                            noun="Detail"
                            render={(d, update) => (
                                <div className={grid}>
                                    <TextField
                                        label="Label"
                                        value={d.label}
                                        onChange={(label) => update({ label })}
                                    />
                                    <TextField
                                        label="Value"
                                        value={d.value}
                                        onChange={(value) => update({ value })}
                                    />
                                </div>
                            )}
                        />
                    </Group>

                    <Group
                        legend="Timeline"
                        description="One factual sentence per event, each with its source. Shown oldest first."
                    >
                        <Repeat
                            items={form.events}
                            onChange={(events) => set({ events })}
                            blank={{
                                date: '',
                                type: 'other',
                                description: '',
                                url: '',
                                amount: '',
                                harm: '',
                                kind: '',
                                confirmation: '',
                                incident: '',
                            }}
                            noun="Event"
                            render={(e, update) => (
                                <>
                                    <div className={grid}>
                                        <TextField
                                            label="Date"
                                            type="date"
                                            value={e.date}
                                            onChange={(date) =>
                                                update({ date })
                                            }
                                            required
                                        />
                                        <SelectField
                                            label="Type"
                                            value={e.type}
                                            onChange={(type) =>
                                                update({ type })
                                            }
                                            options={options(EVENT_TYPES)}
                                        />
                                    </div>
                                    <TextAreaField
                                        label="Description"
                                        value={e.description}
                                        onChange={(description) =>
                                            update({ description })
                                        }
                                        rows={2}
                                        required
                                    />
                                    <div className={grid}>
                                        <TextField
                                            label="Source link"
                                            type="url"
                                            value={e.url}
                                            onChange={(url) => update({ url })}
                                            required
                                        />
                                        <TextField
                                            label="Amount (whole dollars)"
                                            value={e.amount}
                                            onChange={(amount) =>
                                                update({ amount })
                                            }
                                            hint="Settlements and judgments only"
                                        />
                                        <SelectField
                                            label="Harm"
                                            value={e.harm}
                                            onChange={(harm) =>
                                                update({ harm })
                                            }
                                            options={options(HARMS, 'Not set')}
                                            hint="The worst harm the source describes. Set it once per incident; the Documented harm score uses it"
                                        />
                                        <SelectField
                                            label="Kind of conduct"
                                            value={e.kind}
                                            onChange={(kind) =>
                                                update({ kind })
                                            }
                                            options={options(
                                                EVENT_KINDS,
                                                'Not set'
                                            )}
                                            hint="What sort of conduct. The Documented harm score uses it"
                                        />
                                        <SelectField
                                            label="Confirmation"
                                            value={e.confirmation}
                                            onChange={(confirmation) =>
                                                update({ confirmation })
                                            }
                                            options={options(
                                                CONFIRMATIONS,
                                                'From the record (default)'
                                            )}
                                            hint="Incidents only. Leave on default unless the incident’s outcomes give the wrong answer: alleged counts at half"
                                        />
                                        {!isIncident(e) &&
                                            e.type !== 'commendation' && (
                                                <SelectField
                                                    label="Linked incident"
                                                    value={e.incident}
                                                    onChange={(incident) =>
                                                        update({ incident })
                                                    }
                                                    options={incidentOptions(
                                                        form.events,
                                                        e.incident
                                                    )}
                                                    hint="Outcomes only: the incident this charge, verdict, firing or settlement is about. Its proof shows only there. Needed when the profile has several incidents"
                                                />
                                            )}
                                    </div>
                                </>
                            )}
                        />
                    </Group>

                    <Group
                        legend="News and video"
                        description="The sources behind the profile's facts."
                    >
                        <Repeat
                            items={form.sources}
                            onChange={(sources) => set({ sources })}
                            blank={{ url: '', title: '', date: '' }}
                            noun="Source"
                            render={(s, update) => (
                                <div className={grid}>
                                    <TextField
                                        label="Link"
                                        type="url"
                                        value={s.url}
                                        onChange={(url) => update({ url })}
                                        required
                                        className="sm:col-span-2"
                                    />
                                    <TextField
                                        label="Headline or video title"
                                        value={s.title}
                                        onChange={(title) => update({ title })}
                                        required
                                    />
                                    <TextField
                                        label="Published"
                                        type="date"
                                        value={s.date}
                                        onChange={(date) => update({ date })}
                                        required
                                    />
                                </div>
                            )}
                        />
                    </Group>

                    <Group
                        legend="Photos, video and posts"
                        description="Photos need a reuse license, a credit and alt text. Upload the file here (JPEG, PNG or WebP, 600 KB at most)."
                    >
                        <Repeat
                            items={form.media}
                            onChange={(media) => set({ media })}
                            blank={blankMedia}
                            noun="Item"
                            render={(m, update) => {
                                const shown = MEDIA_FIELDS[m.type] ?? [];
                                const has = (k: keyof MediaForm) =>
                                    shown.includes(k);
                                return (
                                    <div className={grid}>
                                        <SelectField
                                            label="Kind"
                                            value={m.type}
                                            onChange={(type) =>
                                                update({ type })
                                            }
                                            options={options(MEDIA_TYPES)}
                                        />
                                        <TextField
                                            label={
                                                m.type === 'photo'
                                                    ? 'Page with the license'
                                                    : 'Link'
                                            }
                                            type="url"
                                            value={m.url}
                                            onChange={(url) => update({ url })}
                                            required
                                        />
                                        {has('file') && (
                                            <PhotoUpload
                                                label="File"
                                                noun="photo"
                                                value={m.file}
                                                onChange={(file) =>
                                                    update({ file })
                                                }
                                                prefix={MEDIA_PREFIX}
                                                profileId={form.id}
                                                required
                                            />
                                        )}
                                        <TextField
                                            label={
                                                m.type === 'photo'
                                                    ? 'Caption'
                                                    : 'Title'
                                            }
                                            value={m.title}
                                            onChange={(title) =>
                                                update({ title })
                                            }
                                            required={
                                                m.type === 'youtube' ||
                                                m.type === 'article'
                                            }
                                        />
                                        <TextField
                                            label="Date"
                                            type="date"
                                            value={m.date}
                                            onChange={(date) =>
                                                update({ date })
                                            }
                                            required={m.type !== 'photo'}
                                        />
                                        <TextField
                                            label={
                                                m.type === 'tweet'
                                                    ? 'Account'
                                                    : m.type === 'youtube'
                                                      ? 'Channel'
                                                      : 'Publisher'
                                            }
                                            value={m.source}
                                            onChange={(source) =>
                                                update({ source })
                                            }
                                        />
                                        {has('credit') && (
                                            <TextField
                                                label="Credit"
                                                value={m.credit}
                                                onChange={(credit) =>
                                                    update({ credit })
                                                }
                                                required
                                            />
                                        )}
                                        {has('license') && (
                                            <SelectField
                                                label="License"
                                                value={m.license}
                                                onChange={(license) =>
                                                    update({ license })
                                                }
                                                options={licenseOptions}
                                                required
                                            />
                                        )}
                                        {has('licenseUrl') && (
                                            <TextField
                                                label="License link"
                                                type="url"
                                                value={m.licenseUrl}
                                                onChange={(licenseUrl) =>
                                                    update({ licenseUrl })
                                                }
                                                hint="Required for Creative Commons"
                                            />
                                        )}
                                        {has('alt') && (
                                            <TextAreaField
                                                label="Alt text"
                                                value={m.alt}
                                                onChange={(alt) =>
                                                    update({ alt })
                                                }
                                                rows={2}
                                                required
                                                className="sm:col-span-2"
                                            />
                                        )}
                                        {has('text') && (
                                            <TextAreaField
                                                label="The post's words, exactly"
                                                value={m.text}
                                                onChange={(text) =>
                                                    update({ text })
                                                }
                                                rows={3}
                                                className="sm:col-span-2"
                                            />
                                        )}
                                    </div>
                                );
                            }}
                        />
                    </Group>
                </>
            )}

            <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:flex-row sm:justify-end">
                <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="min-h-10"
                    onClick={onCancel}
                    disabled={busy}
                >
                    Cancel
                </Button>
                <Button
                    type="submit"
                    size="lg"
                    className="min-h-10"
                    disabled={busy}
                >
                    {busy ? 'Saving…' : saveLabel}
                </Button>
            </div>
        </form>
    );
}
