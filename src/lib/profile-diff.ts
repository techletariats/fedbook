// What a revision changes on a published profile, field by field and item by item, for the admin
// review page: it highlights the changes in the preview and lists them. Pure and tested; the
// public pages never use it.
import {
    CASE_STATUSES,
    EMPLOYED,
    EVENT_TYPES,
    MEDIA_TYPES,
    ROLES,
    SEPARATIONS,
    type MediaItem,
    type ProfileRecord,
    type Source,
    type TimelineEvent,
} from './profile-data';
import { stableJson } from './publication';
import { formatDate, siteName } from './profiles';

export type ChangeKind = 'added' | 'removed' | 'changed';

/** A field that's one value on the page, such as the position or the case status. */
export interface FieldChange {
    kind: ChangeKind;
    /** What it was, as shown, or empty when it's new. */
    before: string;
    /** What it is now, as shown, or empty when it's removed. */
    after: string;
    /** For a field with parts (summary, case status): the parts that changed, like `['text']`. */
    parts: string[];
}

/** One item of a list, in the proposed order, with the removed ones where they used to be. */
export interface ItemChange<T> {
    /** Undefined when the item didn't change. */
    kind?: ChangeKind;
    /** The item as proposed, or as it was when it's removed. */
    item: T;
    /** The item as it was, when it changed. */
    before?: T;
    /** The fields that changed, like `['description', 'url']`. */
    fields: string[];
    /** The id of its spot in the preview, when it changed. */
    anchor?: string;
}

export const FIELDS = [
    'name',
    'position',
    'role',
    'department',
    'departmentUrl',
    'district',
    'districtUrl',
    'location',
    'image',
    'employment',
    'caseStatus',
    'summary',
    'added',
] as const;

export type Field = (typeof FIELDS)[number];

export interface ProfileDiff {
    fields: Partial<Record<Field, FieldChange>>;
    keywords: ItemChange<string>[];
    details: ItemChange<{ label: string; value: string }>[];
    events: ItemChange<TimelineEvent>[];
    sources: ItemChange<Source>[];
    media: ItemChange<MediaItem>[];
}

/** A line for the list of changes, with the spot in the preview it points to. */
export interface ChangeLine {
    kind: ChangeKind;
    text: string;
    anchor?: string;
}

const same = (a: unknown, b: unknown) => stableJson(a) === stableJson(b);

/** "Minneapolis, MN", or whichever of the two there is. */
const location = (p: ProfileRecord) =>
    [p.city, p.state].filter(Boolean).join(', ');

const caseText = (s: ProfileRecord['caseStatus']) =>
    s
        ? `${CASE_STATUSES[s.value] ?? s.value}, as of ${formatDate(s.date)}`
        : '';

/** "Fired, Jun 1, 2020", "Employed", or "" when unknown (nothing to show). */
const employmentText = (e: ProfileRecord['employment'] | undefined) => {
    if (!e || e.employed === 'unknown') return '';
    const what =
        e.employed === 'no' && e.separation
            ? SEPARATIONS[e.separation]
            : EMPLOYED[e.employed];
    return e.date ? `${what}, as of ${formatDate(e.date)}` : what;
};

/** Each field as the page shows it, and its parts for the ones made of several. */
const VALUES: Record<
    Field,
    (p: ProfileRecord) => { shown: string; parts?: Record<string, unknown> }
> = {
    name: (p) => ({ shown: p.name }),
    position: (p) => ({ shown: p.position }),
    role: (p) => ({ shown: ROLES[p.role]?.label ?? p.role }),
    department: (p) => ({ shown: p.department }),
    departmentUrl: (p) => ({ shown: p.departmentUrl }),
    district: (p) => ({ shown: p.district }),
    districtUrl: (p) => ({ shown: p.districtUrl }),
    location: (p) => ({
        shown: location(p),
        parts: { city: p.city, state: p.state },
    }),
    image: (p) => ({ shown: p.image }),
    employment: (p) => ({
        shown: employmentText(p.employment),
        parts: p.employment && {
            employed: p.employment.employed,
            separation: p.employment.separation ?? '',
            date: p.employment.date ?? '',
            url: p.employment.url ?? '',
        },
    }),
    caseStatus: (p) => ({
        shown: caseText(p.caseStatus),
        parts: p.caseStatus && {
            value: p.caseStatus.value,
            date: p.caseStatus.date,
            url: p.caseStatus.url,
        },
    }),
    summary: (p) => ({
        shown: p.summary?.text ?? '',
        parts: p.summary && {
            text: p.summary.text,
            url: p.summary.url,
            source: p.summary.source,
        },
    }),
    added: (p) => ({ shown: p.added ? formatDate(p.added) : '' }),
};

function fieldChange(
    field: Field,
    before: ProfileRecord,
    after: ProfileRecord
): FieldChange | undefined {
    const a = VALUES[field](before);
    const b = VALUES[field](after);
    const pa = a.parts ?? { value: a.shown };
    const pb = b.parts ?? { value: b.shown };
    if (same(pa, pb)) return undefined;
    const kind: ChangeKind = !a.shown
        ? 'added'
        : !b.shown
          ? 'removed'
          : 'changed';
    const parts =
        a.parts && b.parts
            ? Object.keys(pb).filter((k) => !same(pa[k], pb[k]))
            : [];
    return { kind, before: a.shown, after: b.shown, parts };
}

/**
 * Pairs the items of two lists: first the ones that didn't change at all, then, for each key in
 * turn, the ones that share it (a changed item). What's left is added or removed. Removed items
 * go back where they were, after the item they used to follow.
 */
export function diffList<T>(
    before: T[],
    after: T[],
    keys: ((item: T) => string)[],
    anchor: (index: number) => string
): ItemChange<T>[] {
    const matchOf = new Map<number, number>(); // after index → before index
    const taken = new Set<number>();
    const tests: ((a: T, b: T) => boolean)[] = [
        same,
        ...keys.map((key) => (a: T, b: T) => {
            const k = key(a);
            return k !== '' && k === key(b);
        }),
    ];
    for (const test of tests)
        after.forEach((b, j) => {
            if (matchOf.has(j)) return;
            const i = before.findIndex((a, i) => !taken.has(i) && test(a, b));
            if (i < 0) return;
            matchOf.set(j, i);
            taken.add(i);
        });

    const rows: (ItemChange<T> & { at?: number })[] = after.map((item, j) => {
        const i = matchOf.get(j);
        if (i === undefined) return { kind: 'added', item, fields: [] };
        const old = before[i];
        if (same(old, item)) return { item, fields: [], at: i };
        const keys = new Set([
            ...Object.keys(old as object),
            ...Object.keys(item as object),
        ]);
        const fields = [...keys].filter(
            (k) =>
                !same(
                    (old as Record<string, unknown>)[k],
                    (item as Record<string, unknown>)[k]
                )
        );
        return { kind: 'changed', item, before: old, fields, at: i };
    });

    // Put each removed item right after the nearest earlier item that's still there.
    before.forEach((item, i) => {
        if (taken.has(i)) return;
        let k = rows.length - 1;
        while (k >= 0 && !((rows[k].at ?? -1) < i && rows[k].at !== undefined))
            k--;
        // After any items already put back there, so they keep their order.
        rows.splice(k + 1, 0, { kind: 'removed', item, fields: [], at: i });
    });

    let n = 0;
    return rows.map(({ at, ...row }) => {
        void at;
        return row.kind ? { ...row, anchor: anchor(n++) } : row;
    });
}

const mediaKey = (m: MediaItem) =>
    `${m.type} ${m.type === 'photo' ? m.file : m.url}`;

/** Everything a revision changes, from the live profile to the proposed one. */
export function diffProfile(
    before: ProfileRecord,
    after: ProfileRecord
): ProfileDiff {
    const fields: ProfileDiff['fields'] = {};
    for (const field of FIELDS) {
        const change = fieldChange(field, before, after);
        if (change) fields[field] = change;
    }
    return {
        fields,
        keywords: diffList(
            before.keywords,
            after.keywords,
            [],
            (n) => `change-keyword-${n}`
        ),
        details: diffList(
            before.details,
            after.details,
            [(d) => d.label],
            (n) => `change-detail-${n}`
        ),
        events: diffList(
            before.events,
            after.events,
            [(e) => `${e.date} ${e.type}`, (e) => e.url, (e) => e.description],
            (n) => `change-event-${n}`
        ),
        sources: diffList(
            before.sources,
            after.sources,
            [(s) => s.url, (s) => s.title],
            (n) => `change-source-${n}`
        ),
        media: diffList(
            before.media,
            after.media,
            [mediaKey, (m) => `${m.type} ${m.title}`],
            (n) => `change-media-${n}`
        ),
    };
}

/** Whether the diff has anything in it. */
export const hasChanges = (diff: ProfileDiff) =>
    Object.keys(diff.fields).length > 0 ||
    (['keywords', 'details', 'events', 'sources', 'media'] as const).some((k) =>
        diff[k].some((row) => row.kind)
    );

export const fieldAnchor = (field: Field) => `change-field-${field}`;

const LABELS: Record<Field, string> = {
    name: 'Name',
    position: 'Position',
    role: 'Role',
    department: 'Department',
    departmentUrl: 'Department website',
    district: 'District',
    districtUrl: 'District source',
    location: 'Location',
    image: 'Headshot',
    employment: 'Employment',
    caseStatus: 'Case status',
    summary: 'Summary',
    added: 'Date added',
};

const PART_LABELS: Record<string, string> = {
    text: 'text',
    source: 'source name',
    url: 'source link',
    value: 'status',
    employed: 'employed',
    separation: 'how they left',
    harm: 'harm',
    kind: 'kind of conduct',
    confirmation: 'confirmation',
    incident: 'linked incident',
    date: 'date',
    city: 'city',
    state: 'state',
    description: 'description',
    type: 'type',
    amount: 'amount',
    title: 'title',
    alt: 'alt text',
    credit: 'credit',
    license: 'license',
    licenseUrl: 'license link',
    file: 'file',
    videoId: 'video',
};

const partList = (parts: string[]) =>
    parts.map((p) => PART_LABELS[p] ?? p).join(', ');

/** Long text cut to a line, for the list of changes. */
export function clip(text: string, max = 90): string {
    const t = text.replace(/\s+/g, ' ').trim();
    return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

const WORD: Record<ChangeKind, string> = {
    added: 'New',
    removed: 'Removed',
    changed: 'Changed',
};

const at = (date: string) => (date ? `, ${formatDate(date)}` : '');

function fieldLine(field: Field, c: FieldChange): string {
    const label = LABELS[field];
    if (field === 'summary') {
        if (c.kind !== 'changed') return `Summary ${c.kind}`;
        return c.parts.length === 1 && c.parts[0] === 'text'
            ? 'Summary edited'
            : `Summary edited (${partList(c.parts)})`;
    }
    if (
        (field === 'caseStatus' || field === 'employment') &&
        c.kind === 'changed'
    ) {
        const main =
            field === 'caseStatus' ? ['value'] : ['employed', 'separation'];
        const only = c.parts.filter((p) => !main.includes(p));
        const [from, to] = [c.before, c.after].map((s) => s.split(',')[0]);
        if (c.parts.some((p) => main.includes(p)))
            return `${label}: ${from} → ${to}${only.length ? ` (and its ${partList(only)})` : ''}`;
        return `${label} ${partList(c.parts)} changed`;
    }
    if (c.kind === 'added') return `${label} added: ${clip(c.after)}`;
    if (c.kind === 'removed') return `${label} removed (was ${clip(c.before)})`;
    return `${label}: ${clip(c.before, 50)} → ${clip(c.after, 50)}`;
}

/** Where the preview shows each header field, if it does. */
const SPOT: Partial<Record<Field, Field>> = {
    name: 'name',
    image: 'image',
    position: 'position',
    department: 'department',
    district: 'district',
    districtUrl: 'district',
    location: 'location',
};

/** The changes as lines a person can read, in the order the page shows them. */
export function describeDiff(diff: ProfileDiff): ChangeLine[] {
    const lines: ChangeLine[] = [];
    const header: Field[] = [
        'name',
        'image',
        'position',
        'role',
        'department',
        'departmentUrl',
        'district',
        'districtUrl',
        'location',
        'added',
    ];
    for (const field of header) {
        const c = diff.fields[field];
        if (c)
            lines.push({
                kind: c.kind,
                text: fieldLine(field, c),
                anchor: SPOT[field] && fieldAnchor(SPOT[field]),
            });
    }
    for (const d of diff.details)
        if (d.kind)
            lines.push({
                kind: d.kind,
                anchor: d.anchor,
                text:
                    d.kind === 'changed' && d.before
                        ? `${d.item.label}: ${d.before.value} → ${d.item.value}`
                        : `${WORD[d.kind]} detail: ${d.item.label}: ${d.item.value}`,
            });
    for (const field of ['employment', 'caseStatus'] as const) {
        const c = diff.fields[field];
        if (c)
            lines.push({
                kind: c.kind,
                text: fieldLine(field, c),
                anchor: fieldAnchor(field),
            });
    }
    for (const k of diff.keywords)
        if (k.kind)
            lines.push({
                kind: k.kind,
                anchor: k.anchor,
                text: `${k.kind === 'added' ? 'Tag added' : 'Tag removed'}: ${k.item}`,
            });
    if (diff.fields.summary)
        lines.push({
            kind: diff.fields.summary.kind,
            text: fieldLine('summary', diff.fields.summary),
            anchor: fieldAnchor('summary'),
        });
    for (const e of diff.events) {
        if (!e.kind) continue;
        const what = `${EVENT_TYPES[e.item.type] ?? e.item.type}: ${clip(e.item.description, 70)}`;
        lines.push({
            kind: e.kind,
            anchor: e.anchor,
            text:
                e.kind === 'changed'
                    ? `Changed event${at(e.item.date)} (${partList(e.fields)}): ${what}`
                    : `${WORD[e.kind]} event${at(e.item.date)}: ${what}`,
        });
    }
    for (const m of diff.media) {
        if (!m.kind) continue;
        const kind = (MEDIA_TYPES[m.item.type] ?? m.item.type).toLowerCase();
        const name = clip(m.item.title || siteName(m.item.url), 70);
        lines.push({
            kind: m.kind,
            anchor: m.anchor,
            text:
                m.kind === 'changed'
                    ? `Changed ${kind} (${partList(m.fields)}): ${name}`
                    : `${WORD[m.kind]} ${kind}${at(m.item.date)}: ${name}`,
        });
    }
    for (const s of diff.sources) {
        if (!s.kind) continue;
        const name = clip(s.item.title || siteName(s.item.url), 70);
        lines.push({
            kind: s.kind,
            anchor: s.anchor,
            text:
                s.kind === 'changed'
                    ? `Changed news link (${partList(s.fields)}): ${name}`
                    : `${WORD[s.kind]} news link${at(s.item.date)}: ${name}`,
        });
    }
    return lines;
}

/** For the preview: a field's change, if it has one. */
export const fieldOf = (diff: ProfileDiff | undefined, field: Field) =>
    diff?.fields[field];
