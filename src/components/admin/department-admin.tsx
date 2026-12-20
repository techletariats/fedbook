'use client';

// /admin/departments: department rows (about, place, website, links), drafts first. Each has the
// same actions as a profile. A department's page on the site lists its published profiles; the
// row adds the about and links once it's published.
import { useCallback, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import { Button } from '@/components/atoms/button';
import {
    DEPARTMENT_LINK_TYPES,
    departmentId,
    validateDepartment,
    type DepartmentRecord,
} from '@/lib/department-data';
import { DEPARTMENTS } from '@/lib/firestore-profiles';
import { STATES } from '@/lib/profile-data';
import {
    ACTIONS,
    actionsFor,
    createDraftWrite,
    deleteWrite,
    saveWrite,
    transitionWrite,
    type Action,
    type Meta,
} from '@/lib/publication';
import { useAdmin } from './admin-session';
import {
    loadDepartments,
    loadProfileSummaries,
    statusOf,
    target,
    useLoad,
} from './admin-data';
import {
    ConfirmButton,
    Notice,
    SelectField,
    StatusBadge,
    TextAreaField,
    TextField,
} from './ui';

const now = () => new Date().toISOString();

const blank: DepartmentRecord = {
    id: '',
    name: '',
    state: '',
    city: '',
    website: '',
    links: [],
};

const linkOptions = Object.entries(DEPARTMENT_LINK_TYPES).map(([value, t]) => ({
    value,
    label: t.label,
}));
const stateOptions = [
    { value: '', label: 'None' },
    ...Object.entries(STATES).map(([value, label]) => ({
        value,
        label: `${label} (${value})`,
    })),
];

function DepartmentForm({
    initial,
    isNew,
    onSave,
    onCancel,
}: {
    initial: DepartmentRecord;
    isNew: boolean;
    onSave: (d: DepartmentRecord) => Promise<void>;
    onCancel: () => void;
}) {
    const [d, setD] = useState(initial);
    const [about, setAbout] = useState(
        initial.about ?? { text: '', url: '', source: '' }
    );
    const [errors, setErrors] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const errorRef = useRef<HTMLDivElement>(null);
    const set = (patch: Partial<DepartmentRecord>) =>
        setD((x) => ({ ...x, ...patch }));

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        const input = {
            ...d,
            id: departmentId(d.name),
            ...(about.text || about.url || about.source
                ? { about }
                : { about: undefined }),
        };
        const checked = validateDepartment(input);
        if (!checked.department) {
            setErrors(checked.errors);
            requestAnimationFrame(() => errorRef.current?.focus());
            return;
        }
        setBusy(true);
        try {
            await onSave(checked.department);
        } catch (err) {
            setErrors([err instanceof Error ? err.message : String(err)]);
        } finally {
            setBusy(false);
        }
    }

    return (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            {errors.length > 0 && (
                <div ref={errorRef} tabIndex={-1} className="outline-none">
                    <Notice tone="error" title="Fix these before saving">
                        <ul className="list-disc ps-5">
                            {errors.map((e) => (
                                <li key={e}>{e}</li>
                            ))}
                        </ul>
                    </Notice>
                </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                    label="Name"
                    value={d.name}
                    onChange={(name) => set({ name })}
                    readOnly={!isNew}
                    required
                    hint={
                        isNew
                            ? `Exactly as the profiles spell it. Address: /departments/${departmentId(d.name) || '…'}`
                            : 'The name makes the address, so it can’t change here.'
                    }
                    className="sm:col-span-2"
                />
                <SelectField
                    label="State"
                    value={d.state}
                    onChange={(state) =>
                        set({ state: state as DepartmentRecord['state'] })
                    }
                    options={stateOptions}
                    hint="Of the department itself, not its people"
                />
                <TextField
                    label="City or county"
                    value={d.city}
                    onChange={(city) => set({ city })}
                    hint="Empty for statewide agencies"
                />
                <TextField
                    label="Official website"
                    type="url"
                    value={d.website}
                    onChange={(website) => set({ website })}
                    className="sm:col-span-2"
                />
            </div>
            <TextAreaField
                label="About"
                value={about.text}
                onChange={(text) => setAbout({ ...about, text })}
                hint="One to three neutral sentences, in your own words"
            />
            <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                    label="About source link"
                    type="url"
                    value={about.url}
                    onChange={(url) => setAbout({ ...about, url })}
                />
                <TextField
                    label="Source name"
                    value={about.source}
                    onChange={(source) => setAbout({ ...about, source })}
                    hint="Defaults to the site’s address"
                />
            </div>
            <fieldset className="flex flex-col gap-3">
                <legend className="mb-2 text-sm font-medium">Links</legend>
                {d.links.map((l, i) => {
                    const update = (patch: Partial<typeof l>) =>
                        set({
                            links: d.links.map((x, j) =>
                                j === i ? { ...x, ...patch } : x
                            ),
                        });
                    return (
                        <div
                            key={i}
                            className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2"
                        >
                            <SelectField
                                label="Kind"
                                value={l.type}
                                onChange={(type) =>
                                    update({ type: type as typeof l.type })
                                }
                                options={linkOptions}
                            />
                            <TextField
                                label="Link"
                                type="url"
                                value={l.url}
                                onChange={(url) => update({ url })}
                                required
                            />
                            <TextField
                                label={
                                    l.type === 'news'
                                        ? 'Headline'
                                        : 'Label (optional)'
                                }
                                value={l.title}
                                onChange={(title) => update({ title })}
                                required={l.type === 'news'}
                            />
                            {l.type === 'news' && (
                                <TextField
                                    label="Published"
                                    type="date"
                                    value={l.date}
                                    onChange={(date) => update({ date })}
                                    required
                                />
                            )}
                            <div className="sm:col-span-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="lg"
                                    className="min-h-10"
                                    onClick={() =>
                                        set({
                                            links: d.links.filter(
                                                (_, j) => j !== i
                                            ),
                                        })
                                    }
                                >
                                    <Trash2 aria-hidden />
                                    Remove link {i + 1}
                                </Button>
                            </div>
                        </div>
                    );
                })}
                <div>
                    <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="min-h-10"
                        onClick={() =>
                            set({
                                links: [
                                    ...d.links,
                                    {
                                        type: 'news',
                                        url: '',
                                        title: '',
                                        date: '',
                                    },
                                ],
                            })
                        }
                    >
                        <Plus aria-hidden />
                        Add link
                    </Button>
                </div>
            </fieldset>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
                    {busy ? 'Saving…' : isNew ? 'Save as draft' : 'Save'}
                </Button>
            </div>
        </form>
    );
}

const confirmBody: Record<Action, string> = {
    approve:
        'Its about and links show on its page (once one of its profiles is published).',
    unpublish:
        'Its page keeps listing its profiles, without the about and links.',
    reject: 'It’s hidden from the public and kept under Rejected.',
    reopen: 'It stays hidden until you publish it.',
};

export function DepartmentAdmin() {
    const admin = useAdmin();
    const load = useCallback(async () => {
        const options = await admin.authorized();
        const [departments, profiles] = await Promise.all([
            loadDepartments(options),
            loadProfileSummaries(options),
        ]);
        return { departments, profiles };
    }, [admin]);
    const { data, error, loading, reload } = useLoad(load);
    const [query, setQuery] = useState('');
    const [editing, setEditing] = useState<string | 'new' | null>(null);
    const [message, setMessage] = useState<{
        tone: 'success' | 'error' | 'warning';
        text: string;
    } | null>(null);

    const counts = useMemo(() => {
        const m = new Map<string, { published: number; draft: number }>();
        for (const p of data?.profiles ?? []) {
            const id = departmentId(p.department);
            const c = m.get(id) ?? { published: 0, draft: 0 };
            if (p.status === 'published') c.published++;
            else if (p.status === 'draft') c.draft++;
            m.set(id, c);
        }
        return m;
    }, [data]);

    const list = useMemo(() => {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean);
        const rank = { draft: 0, published: 1, rejected: 2 };
        return (data?.departments ?? [])
            .filter(({ department: d }) =>
                words.every((w) =>
                    [d.name, d.city, d.state]
                        .join(' ')
                        .toLowerCase()
                        .includes(w)
                )
            )
            .sort(
                (a, b) =>
                    rank[statusOf(a.meta)] - rank[statusOf(b.meta)] ||
                    a.department.name.localeCompare(b.department.name)
            );
    }, [data, query]);

    async function save(
        writes: Parameters<typeof admin.save>[0],
        done: string
    ) {
        try {
            const note = await admin.save(writes);
            setEditing(null);
            await reload();
            setMessage({
                tone: note ? 'warning' : 'success',
                text: note ?? done,
            });
        } catch (e) {
            setMessage({
                tone: 'error',
                text: e instanceof Error ? e.message : String(e),
            });
            throw e;
        }
    }

    return (
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <h1 className="font-heading text-2xl font-semibold tracking-tight">
                    Departments
                </h1>
                <Button
                    size="lg"
                    className="min-h-10"
                    onClick={() => setEditing('new')}
                >
                    <Plus aria-hidden />
                    New department
                </Button>
            </div>
            <p className="max-w-prose text-sm text-muted-foreground">
                Optional extras on top of the profiles. A department’s page
                lists whoever has it as their department; a published row adds
                its about, website and links.
            </p>
            {message && <Notice tone={message.tone}>{message.text}</Notice>}
            {editing === 'new' && (
                <section
                    aria-labelledby="new-dept"
                    className="rounded-xl bg-card p-4 ring-1 ring-foreground/10"
                >
                    <h2
                        id="new-dept"
                        className="mb-4 font-heading text-lg font-semibold"
                    >
                        New department
                    </h2>
                    <DepartmentForm
                        initial={blank}
                        isNew
                        onCancel={() => setEditing(null)}
                        onSave={async (d) => {
                            if (
                                data?.departments.some(
                                    (x) => x.department.id === d.id
                                )
                            )
                                throw new Error(
                                    `There’s already a department at /departments/${d.id}.`
                                );
                            await save(
                                [
                                    createDraftWrite(
                                        target,
                                        DEPARTMENTS,
                                        d,
                                        now()
                                    ),
                                ],
                                `Saved “${d.name}” as a draft.`
                            );
                        }}
                    />
                </section>
            )}
            <TextField
                label="Search departments"
                type="search"
                value={query}
                onChange={setQuery}
                className="max-w-md"
            />
            {error && (
                <Notice tone="error" title="Couldn’t load departments">
                    {error}
                </Notice>
            )}
            {loading && !data && (
                <p role="status" className="text-sm text-muted-foreground">
                    Loading departments…
                </p>
            )}
            {data && list.length === 0 && (
                <p className="text-sm text-muted-foreground">
                    No departments match.
                </p>
            )}
            <ul className="flex flex-col gap-3">
                {list.map(({ department: d, meta }) => (
                    <DepartmentItem
                        key={d.id}
                        department={d}
                        meta={meta}
                        count={counts.get(d.id)}
                        editing={editing === d.id}
                        onEdit={() => setEditing(d.id)}
                        onCancel={() => setEditing(null)}
                        save={save}
                    />
                ))}
            </ul>
        </div>
    );
}

function DepartmentItem({
    department: d,
    meta,
    count,
    editing,
    onEdit,
    onCancel,
    save,
}: {
    department: DepartmentRecord;
    meta: Partial<Meta>;
    count?: { published: number; draft: number };
    editing: boolean;
    onEdit: () => void;
    onCancel: () => void;
    save: (
        writes: Parameters<ReturnType<typeof useAdmin>['save']>[0],
        done: string
    ) => Promise<void>;
}) {
    const status = statusOf(meta);
    const people = [
        count?.published ? `${count.published} published` : '',
        count?.draft ? `${count.draft} draft` : '',
    ].filter(Boolean);
    const problems = validateDepartment(d).errors;
    return (
        <li className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-medium">{d.name}</h2>
                <StatusBadge status={status} />
            </div>
            <p className="text-sm text-muted-foreground">
                {[d.city, d.state].filter(Boolean).join(', ') || 'No place'} ·{' '}
                {people.length
                    ? `Profiles: ${people.join(', ')}`
                    : 'No profiles'}{' '}
                · {d.links.length} link{d.links.length === 1 ? '' : 's'}
                {d.about ? ' · about' : ''}
            </p>
            {editing ? (
                <DepartmentForm
                    initial={d}
                    isNew={false}
                    onCancel={onCancel}
                    onSave={(edited) =>
                        save(
                            [
                                saveWrite(
                                    target,
                                    DEPARTMENTS,
                                    edited,
                                    meta,
                                    now()
                                ),
                            ],
                            `Saved “${edited.name}”.`
                        )
                    }
                />
            ) : (
                <div className="flex flex-wrap gap-2">
                    <Button
                        variant="outline"
                        size="lg"
                        className="min-h-10"
                        onClick={onEdit}
                    >
                        Edit<span className="sr-only"> {d.name}</span>
                    </Button>
                    {actionsFor(status).map((action) => (
                        <ConfirmButton
                            key={action}
                            label={ACTIONS[action].label}
                            title={`${ACTIONS[action].label}: ${d.name}?`}
                            description={confirmBody[action]}
                            confirmLabel={ACTIONS[action].label}
                            variant={
                                action === 'approve' ? 'default' : 'outline'
                            }
                            destructive={action === 'reject'}
                            disabled={
                                action === 'approve' && problems.length > 0
                            }
                            onConfirm={() =>
                                save(
                                    [
                                        transitionWrite(
                                            target,
                                            DEPARTMENTS,
                                            d.id,
                                            status,
                                            action,
                                            now()
                                        ),
                                    ],
                                    `${d.name}: ${ACTIONS[action].label.toLowerCase()} done.`
                                ).catch(() => {})
                            }
                        />
                    ))}
                    <ConfirmButton
                        label="Delete"
                        title={`Delete ${d.name} for good?`}
                        description="The row is removed. Its page still lists its published profiles, without the about and links."
                        confirmLabel="Delete for good"
                        destructive
                        onConfirm={() =>
                            save(
                                [deleteWrite(target, DEPARTMENTS, d.id)],
                                `Deleted “${d.name}”.`
                            ).catch(() => {})
                        }
                    />
                </div>
            )}
        </li>
    );
}
