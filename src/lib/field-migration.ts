// What `pnpm migrate:fields` writes (2026-12-20): every stored profile (and waiting revision) moves
// from `title` + `status` to `position`, `employment` and `caseStatus`, and its conduct events get
// a proposed `harm` and `kind` for the Record score. Worked out without a network so it's tested.
//   - The mapping is src/lib/legacy-fields.ts (mapLegacy). A profile whose position can't be mapped
//     with confidence isn't written at all: it goes on the review list, and the site keeps
//     deriving its fields (TEMPORARY) until someone fixes it in /admin.
//   - Harm and kind are only proposed for events without them, from the event's own description,
//     and only when the words are clear. Everything else goes on the review list, unguessed.
//   - Each write replaces only the fields it names, with a precondition on the document's update
//     time, so an edit made since the read is never overwritten. Run it again and it does nothing.
//   - The result must pass validateProfile(), or the profile isn't written.
// Node runs this file directly, so use only erasable TypeScript.
import {
    documentId,
    documentName,
    fromFields,
    toFields,
    type FirestoreDocument,
    type FirestoreTarget,
    type Write,
} from './firestore-rest.ts';
import { mapLegacy, type LegacyStatusField } from './legacy-fields.ts';
import {
    validateProfile,
    type EventKind,
    type Harm,
    type ProfileRecord,
    type TimelineEvent,
} from './profile-data.ts';
import { META_FIELDS } from './publication.ts';
import { recordScore, type RecordScore } from './record-score.ts';

export interface TagProposal {
    /** The event's place in the (date-sorted) events list. */
    index: number;
    date: string;
    type: string;
    description: string;
    url: string;
    harm?: Harm;
    kind?: EventKind;
    /** The words that matched. */
    why: string;
}

/** Word patterns → harm, worst first. */
const HARM_WORDS: [Harm, RegExp][] = [
    [
        'death',
        /\b(fatally|killed|killing|kill|died|death|dies|manslaughter|murder|homicide)\b/i,
    ],
    ['sexual', /\b(sexual(ly)?|rape[sd]?|groped|molest\w*)\b/i],
    [
        'serious-injury',
        /\b(shot|shooting|fired (his|her|their) (weapon|gun)|fired into|paralyz\w*|hospitali[sz]ed)\b/i,
    ],
    // Named outright, before injury: "charged with animal cruelty after kicking a dog" is about
    // the animal.
    [
        'animal-cruelty',
        /\b(animal (cruelty|abuse|neglect)|cruelty to (an )?animals?)\b/i,
    ],
    [
        'injury',
        /\b(injur\w*|punch\w*|beat|beating|kick\w*|tased?|taser|stun gun|pepper[- ]spray\w*|chokehold|knee slam|slamm?\w*|assault\w*|struck|dragg\w*|push\w*|rammed|to the (ground|floor)|lost consciousness|stitches|battery)\b/i,
    ],
    [
        'threat',
        /\b(threat\w*|pointed (a|his|her) (gun|weapon)|intimidat\w*|about to be cuffed|warned him he would)\b/i,
    ],
];

/** Patterns → a kind of conduct without physical harm. */
const KIND_WORDS: [EventKind, RegExp][] = [
    [
        'dishonesty',
        /\b(falsif\w*|false statements?|perjury|lied|fabricat\w*|planted|cover[- ]?up|invented)\b/i,
    ],
    [
        'corruption',
        /\b(brib\w*|fraud\w*|embezzl\w*|extort\w*|kickbacks?|racketeer\w*|launder\w*|theft|robbery|stole)\b/i,
    ],
    [
        'abuse-of-power',
        /\b(no warrant|without a warrant|no judge had signed|false arrest|unlawful arrest|civil[- ]rights|under color of law)\b/i,
    ],
    [
        'failure-to-protect',
        /\b(failed to (protect|intervene|render|provide)|duty to (intervene|render aid)|neglect\w*)\b/i,
    ],
];

const HARM_ORDER: Harm[] = [
    'death',
    'sexual',
    'serious-injury',
    'injury',
    'animal-cruelty',
    'threat',
    'none',
];

type Classified = { harm: Harm; kind: EventKind; why: string };

/** Descriptions that may be about stopping an attacker: never proposed, always reviewed. */
const STOPPED_ATTACKER =
    /\b(attacker|gunman|active shooter|mass shooting|school shooter)\b/i;

/** Event types whose description describes conduct, when there's no incident event. */
const LEGAL_CONDUCT = new Set([
    'charged',
    'indicted',
    'pleaded-guilty',
    'pleaded-no-contest',
    'convicted',
]);

/**
 * Which events describe the conduct, so they get a harm and kind: every incident; with no
 * incident, the first charge, indictment, plea or conviction; with none of those either, the
 * firings. One per incident, so repeat incidents aren't counted twice.
 */
export function conductEvents(events: TimelineEvent[]): number[] {
    const idx = (test: (e: TimelineEvent) => boolean) =>
        events.flatMap((e, i) => (test(e) ? [i] : []));
    const incidents = idx((e) => e.type === 'incident');
    if (incidents.length > 0) return incidents;
    const legal = idx((e) => LEGAL_CONDUCT.has(e.type));
    if (legal.length > 0) return [legal[0]];
    return idx((e) => e.type === 'fired');
}

/**
 * A harm and kind for one event, from its description, or a reason it can't be proposed.
 * Physical harm wins: any harm word makes it violence (other, for animal cruelty), at the worst
 * harm found. Without one, a single kind of conduct is proposed; two or more (fraud and false
 * statements) or none go to review.
 */
export function classifyEvent(
    description: string
): Classified | { problem: string } {
    // What they were acquitted of isn't what they did: "convicted of X, and acquitted of a
    // violation causing death" is about X only. ("Pleaded not guilty to X" is still about X.)
    description = description.replace(
        /\b(acquitted|(?<!pleaded )not guilty)\b[^.;]*/gi,
        ''
    );
    if (STOPPED_ATTACKER.test(description))
        return {
            problem:
                'may describe stopping an attacker: set harm and kind by hand, or leave them empty',
        };
    for (const [harm, re] of HARM_WORDS) {
        const m = description.match(re);
        if (m)
            return {
                harm,
                // Neglect is the usual animal cruelty case, so its kind isn't assumed.
                kind: harm === 'animal-cruelty' ? 'other' : 'violence',
                why: `"${m[0]}"`,
            };
    }
    const kinds = KIND_WORDS.flatMap(([kind, re]) => {
        const m = description.match(re);
        return m ? [{ kind, word: m[0] }] : [];
    });
    if (kinds.length === 1)
        return {
            harm: 'none',
            kind: kinds[0].kind,
            why: `"${kinds[0].word}"`,
        };
    if (kinds.length > 1)
        return {
            problem: `more than one kind of conduct (${kinds.map((k) => `${k.kind}: "${k.word}"`).join(', ')})`,
        };
    return { problem: 'no clear words for harm or kind' };
}

/** Proposals for a profile's untagged conduct events, and the ones that need a person. */
export function proposeTags(events: TimelineEvent[]): {
    proposals: TagProposal[];
    review: string[];
} {
    const proposals: TagProposal[] = [];
    const review: string[] = [];
    const conduct = conductEvents(events);
    // With one incident, a charge or verdict naming a worse harm ("convicted of murder" after
    // "shot him twice") says what the incident led to: its harm is used, citing that event.
    const worse =
        conduct.length === 1
            ? events
                  .map((e) => ({ e, c: classifyEvent(e.description) }))
                  .filter(
                      (x): x is { e: TimelineEvent; c: Classified } =>
                          LEGAL_CONDUCT.has(x.e.type) &&
                          'harm' in x.c &&
                          x.c.harm !== 'none'
                  )
                  .sort(
                      (a, b) =>
                          HARM_ORDER.indexOf(a.c.harm) -
                          HARM_ORDER.indexOf(b.c.harm)
                  )[0]
            : undefined;
    for (const i of conduct) {
        const e = events[i];
        if (e.harm || e.kind) continue;
        let c = classifyEvent(e.description);
        const attacker = 'problem' in c && c.problem.startsWith('may describe');
        if (
            worse &&
            worse.e !== e &&
            !attacker &&
            (!('harm' in c) ||
                HARM_ORDER.indexOf(worse.c.harm) < HARM_ORDER.indexOf(c.harm))
        )
            c = {
                harm: worse.c.harm,
                kind: 'violence',
                why: `${worse.c.why} in the ${worse.e.date} ${worse.e.type} event`,
            };
        if ('problem' in c)
            review.push(`event ${e.date} ${e.type}: ${c.problem}`);
        else
            proposals.push({
                index: i,
                date: e.date,
                type: e.type,
                description: e.description,
                url: e.url,
                harm: c.harm,
                kind: c.kind,
                why: c.why,
            });
    }
    return { proposals, review };
}

export interface FieldPlanRow {
    id: string;
    collection: 'profiles' | 'revisions';
    role: string;
    name: string;
    oldTitle: string;
    oldStatus: string;
    /** Already has the new fields and nothing left to do. */
    done: boolean;
    /** Not written: what has to be fixed by hand first. */
    blocking: string[];
    /** Written, but worth a look. */
    review: string[];
    notes: string[];
    profile: ProfileRecord | null;
    proposals: TagProposal[];
    score: RecordScore | null;
    write?: Write;
}

const statusText = (s: LegacyStatusField | undefined) =>
    s?.value ? `${s.value}${s.date ? ` (${s.date})` : ''}` : '';

/** The plan for one profile or revision document. */
export function planFieldDocument(
    target: FirestoreTarget,
    collection: 'profiles' | 'revisions',
    doc: FirestoreDocument
): FieldPlanRow {
    const id = documentId(doc);
    const all = fromFields(doc.fields ?? {});
    const record: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(all))
        if (
            !(META_FIELDS as readonly string[]).includes(k) &&
            !(
                collection === 'revisions' &&
                (k === 'createdAt' || k === 'updatedAt')
            )
        )
            record[k] = v;

    const title = typeof record.title === 'string' ? record.title : '';
    const status =
        record.status && typeof record.status === 'object'
            ? (record.status as LegacyStatusField)
            : undefined;
    const events = (
        Array.isArray(record.events) ? record.events : []
    ) as TimelineEvent[];
    const row: FieldPlanRow = {
        id,
        collection,
        role: String(record.role ?? ''),
        name: String(record.name ?? ''),
        oldTitle: title,
        oldStatus: statusText(status),
        done: false,
        blocking: [],
        review: [],
        notes: [],
        profile: null,
        proposals: [],
        score: null,
    };

    const hasLegacy = 'title' in record || 'status' in record;
    const next: Record<string, unknown> = { ...record };
    delete next.title;
    delete next.status;
    const changed: string[] = [];

    if (hasLegacy || typeof record.position !== 'string' || !record.position) {
        const m = mapLegacy({ role: row.role, title, status, events });
        row.blocking.push(...m.blocking);
        row.review.push(...m.review);
        row.notes.push(...m.notes);
        if (typeof record.position === 'string' && record.position)
            row.notes.push('position already set; kept');
        else next.position = m.position;
        if (!record.employment) next.employment = m.employment;
        if (!record.caseStatus && m.caseStatus) next.caseStatus = m.caseStatus;
        changed.push('position', 'employment', 'caseStatus', 'title', 'status');
    }

    // Tags: proposed on the events sorted as validateProfile stores them.
    const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
    // Only on the first run (the document still has the old fields): afterwards harm and kind are
    // Jade's to set, and a cleared one stays cleared.
    const tags = hasLegacy
        ? proposeTags(sorted)
        : { proposals: [], review: [] as string[] };
    row.review.push(...tags.review);
    if (tags.proposals.length > 0) {
        const tagged = sorted.map((e) => ({ ...e }));
        for (const p of tags.proposals) {
            if (p.harm) tagged[p.index].harm = p.harm;
            if (p.kind) tagged[p.index].kind = p.kind;
        }
        next.events = tagged;
        row.proposals = tags.proposals;
        changed.push('events');
    }

    if (changed.length === 0) {
        row.done = true;
        const checked = validateProfile(next);
        row.profile = checked.profile;
        row.score = checked.profile ? recordScore(checked.profile) : null;
        return row;
    }

    const checked = validateProfile(next);
    if (!checked.profile) {
        if (row.blocking.length === 0)
            row.blocking.push(
                ...checked.errors.map((e) => `doesn't pass the checks: ${e}`)
            );
        // Still show a score for the dry run, from what could be derived.
        row.score = recordScore({
            events: (next.events as TimelineEvent[]) ?? [],
            employment: (next.employment as ProfileRecord['employment']) ?? {
                employed: 'unknown',
            },
            caseStatus: next.caseStatus as ProfileRecord['caseStatus'],
        });
        return row;
    }
    row.profile = checked.profile;
    row.score = recordScore(checked.profile);
    if (row.blocking.length > 0) return row;

    const p = checked.profile;
    const fields: Record<string, unknown> = {
        position: p.position,
        employment: p.employment,
    };
    if (p.caseStatus) fields.caseStatus = p.caseStatus;
    if (changed.includes('events')) fields.events = p.events;
    // In the mask but not in the fields means "delete": title and status go, and caseStatus when
    // there's none.
    const mask = [...new Set(changed)];
    row.write = {
        update: {
            name: documentName(target, `${collection}/${id}`),
            fields: toFields(fields),
        },
        updateMask: { fieldPaths: mask },
        currentDocument: doc.updateTime
            ? { updateTime: doc.updateTime }
            : { exists: true },
    };
    return row;
}

export interface FieldPlan {
    rows: FieldPlanRow[];
    writes: Write[];
}

export function planFieldMigration(
    target: FirestoreTarget,
    profileDocs: FirestoreDocument[],
    revisionDocs: FirestoreDocument[] = []
): FieldPlan {
    const rows = [
        ...profileDocs.map((d) => planFieldDocument(target, 'profiles', d)),
        ...revisionDocs.map((d) => planFieldDocument(target, 'revisions', d)),
    ];
    return {
        rows,
        writes: rows.flatMap((r) => (r.write ? [r.write] : [])),
    };
}

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

const employmentCell = (p: ProfileRecord | null) => {
    if (!p) return '';
    const e = p.employment;
    return [e.employed, e.separation, e.date, e.url ? `[source](${e.url})` : '']
        .filter(Boolean)
        .join(', ');
};

/** The dry run as Markdown: a table per person, then the proposals and review list. */
export function planMarkdown(
    plan: FieldPlan,
    label: string,
    when: string
): string {
    const rows = [...plan.rows].sort(
        (a, b) => (b.score?.score ?? 0) - (a.score?.score ?? 0)
    );
    const blocked = rows.filter((r) => r.blocking.length > 0);
    const review = rows.filter(
        (r) => r.blocking.length === 0 && r.review.length > 0
    );
    const out: string[] = [
        `# Field migration dry run`,
        '',
        `${label}, ${when}. Nothing was written.`,
        '',
        `- Documents: ${rows.length}`,
        `- Would be written: ${plan.writes.length}`,
        `- Already migrated, nothing to do: ${rows.filter((r) => r.done).length}`,
        `- Not written, need a fix first: ${blocked.length}`,
        `- Written, but worth a look: ${review.length}`,
        `- Events with a proposed harm and kind: ${rows.reduce((n, r) => n + r.proposals.length, 0)}`,
        '',
        '## Every profile (highest Record score first)',
        '',
        '| Id | Old title | Old status | Position | Employment | Case status | Score | Review |',
        '| --- | --- | --- | --- | --- | --- | --- | --- |',
        ...rows
            .map((r) =>
                [
                    `${r.collection === 'revisions' ? 'revision ' : ''}${r.id}`,
                    r.oldTitle,
                    r.oldStatus,
                    r.profile?.position ?? '',
                    employmentCell(r.profile),
                    r.profile?.caseStatus
                        ? `${r.profile.caseStatus.value} (${r.profile.caseStatus.date})`
                        : '',
                    String(r.score?.score ?? ''),
                    [
                        ...r.blocking.map((b) => `NOT WRITTEN: ${b}`),
                        ...r.review,
                    ].join('; '),
                ]
                    .map(cell)
                    .join(' | ')
            )
            .map((line) => `| ${line} |`),
        '',
        '## Not written (fix by hand in /admin, then run again)',
        '',
        ...(blocked.length
            ? blocked.map((r) => `- **${r.id}**: ${r.blocking.join('; ')}`)
            : ['None.']),
        '',
        '## Proposed harm and kind',
        '',
        ...rows.flatMap((r) =>
            r.proposals.length
                ? [
                      `### ${r.name || r.id}`,
                      '',
                      ...r.proposals.map(
                          (p) =>
                              `- ${p.date} ${p.type}: **${p.harm}**, **${p.kind}** (from ${p.why}). “${p.description}” [source](${p.url})`
                      ),
                      '',
                  ]
                : []
        ),
        '## Record score breakdowns',
        '',
        ...rows.flatMap((r) =>
            r.score && r.score.items.length
                ? [
                      `### ${r.name || r.id}: ${r.score.score}`,
                      '',
                      ...r.score.items.map(
                          (i) =>
                              `- ${i.points >= 0 ? '+' : ''}${i.points} ${i.label}${i.date ? ` (${i.date})` : ''}: ${i.reason}${i.proof.length ? ` [${i.proof.join(', ')}]` : ''}${i.url ? ` [source](${i.url})` : ''}`
                      ),
                      '',
                  ]
                : []
        ),
    ];
    return out.join('\n');
}
