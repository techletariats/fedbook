'use client';

// Reading Firestore as the signed-in admin, for the admin pages.
import { useCallback, useEffect, useState } from 'react';

import type { DepartmentRecord } from '@/lib/department-data';
import { firebaseConfig } from '@/lib/firebase-config';
import { storageObjectUrl } from '@/lib/photos';
import {
    DEPARTMENTS,
    PROFILES,
    REVISIONS,
    documentToDepartment,
    documentToProfile,
} from '@/lib/firestore-profiles';
import {
    documentId,
    fromFields,
    getDocument,
    listDocuments,
    type RequestOptions,
} from '@/lib/firestore-rest';
import type { CardProfile } from '@/components/profile-card';
import { withDerivedFields } from '@/lib/legacy-fields';
import type {
    Employment,
    MediaItem,
    ProfileRecord,
    Role,
    StateCode,
    TimelineEvent,
} from '@/lib/profile-data';
import { recordScore, type RecordScore } from '@/lib/record-score';
import {
    isPublishStatus,
    type Meta,
    type PublishStatus,
} from '@/lib/publication';

export const target = firebaseConfig;

/** A document's status. Documents from before the migration count as published. */
export const statusOf = (meta: Partial<Meta>): PublishStatus =>
    meta.publishStatus ?? 'published';

/** What the list shows of a profile: its card, its status, its dates and its Record score. */
export interface ProfileSummary extends CardProfile {
    status: PublishStatus;
    meta: Partial<Meta>;
    score: RecordScore;
}

const SUMMARY_FIELDS = [
    'name',
    'position',
    'employment',
    'caseStatus',
    'events',
    // TEMPORARY: the old fields, until `pnpm migrate:fields` has run (src/lib/legacy-fields.ts).
    'title',
    'status',
    'role',
    'department',
    'district',
    'state',
    'city',
    'image',
    'media',
    'publishStatus',
    'createdAt',
    'updatedAt',
    'publishedAt',
    'order',
];

/** Every profile, any status, with only what the list needs. */
export async function loadProfileSummaries(
    options: RequestOptions
): Promise<ProfileSummary[]> {
    const docs = await listDocuments(target, PROFILES, {
        ...options,
        mask: SUMMARY_FIELDS,
    });
    return docs.map((doc) => {
        const f = fromFields(doc.fields ?? {});
        if (!Array.isArray(f.events)) f.events = [];
        withDerivedFields(f);
        const events = f.events as TimelineEvent[];
        const employment = f.employment as Employment;
        const caseStatus = f.caseStatus as ProfileRecord['caseStatus'];
        const meta: Partial<Meta> = {
            publishStatus: isPublishStatus(f.publishStatus)
                ? f.publishStatus
                : undefined,
            createdAt: f.createdAt as string | undefined,
            updatedAt: f.updatedAt as string | undefined,
            publishedAt: f.publishedAt as string | undefined,
            order: f.order as number | undefined,
        };
        return {
            id: documentId(doc),
            name: String(f.name ?? ''),
            position: String(f.position ?? ''),
            employment,
            caseStatus,
            events,
            role: f.role as Role,
            department: String(f.department ?? ''),
            district: String(f.district ?? ''),
            state: (f.state ?? '') as StateCode | '',
            city: String(f.city ?? ''),
            image: String(f.image ?? ''),
            media: Array.isArray(f.media) ? (f.media as MediaItem[]) : [],
            status: statusOf(meta),
            meta,
            score: recordScore({ events, employment, caseStatus }),
        };
    });
}

/** Ids of the published profiles with changes waiting, and when each was proposed. */
export async function loadRevisionIds(
    options: RequestOptions
): Promise<{ id: string; createdAt: string }[]> {
    const docs = await listDocuments(target, REVISIONS, {
        ...options,
        mask: ['createdAt'],
    });
    return docs.map((d) => ({
        id: documentId(d),
        createdAt: String(fromFields(d.fields ?? {}).createdAt ?? ''),
    }));
}

export async function loadProfile(
    id: string,
    options: RequestOptions
): Promise<{
    profile: ProfileRecord;
    meta: Partial<Meta>;
    revision: { profile: ProfileRecord; createdAt: string } | null;
} | null> {
    const [doc, rev] = await Promise.all([
        getDocument(target, `${PROFILES}/${id}`, options),
        getDocument(target, `${REVISIONS}/${id}`, options),
    ]);
    if (!doc) return null;
    const { profile, meta } = documentToProfile(doc);
    let revision = null;
    if (rev) {
        const { createdAt, updatedAt, ...proposed } = fromFields(
            rev.fields ?? {}
        );
        void updatedAt;
        withDerivedFields(proposed); // TEMPORARY, as in documentToProfile.
        revision = {
            profile: proposed as unknown as ProfileRecord,
            createdAt: String(createdAt ?? ''),
        };
    }
    return { profile, meta, revision };
}

export async function loadDepartments(
    options: RequestOptions
): Promise<{ department: DepartmentRecord; meta: Partial<Meta> }[]> {
    const docs = await listDocuments(target, DEPARTMENTS, options);
    return docs
        .map(documentToDepartment)
        .sort((a, b) => a.department.name.localeCompare(b.department.name));
}

/** Loads on mount and on reload(); keeps the last result while reloading. */
export function useLoad<T>(load: () => Promise<T>) {
    const [data, setData] = useState<T | undefined>();
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    const reload = useCallback(async () => {
        setLoading(true);
        try {
            setData(await load());
            setError('');
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        } finally {
            setLoading(false);
        }
    }, [load]);

    useEffect(() => {
        // Loading data from Firestore on mount is the point of this hook.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void reload();
    }, [reload]);

    return { data, error, loading, reload };
}

/** Whether a file is on the deployed site, for photos that arrive in a separate pull request. */
/**
 * Whether a photo isn't in Cloud Storage, by its path in the bucket (profiles/jane-doe.jpg).
 * Asks for the object's metadata, which the rules let anyone read. False while unknown.
 */
export function usePhotoMissing(path: string) {
    const [missing, setMissing] = useState(false);
    useEffect(() => {
        if (!path) return;
        let live = true;
        fetch(storageObjectUrl(path))
            .then((r) => live && setMissing(!r.ok))
            .catch(() => {});
        return () => {
            live = false;
        };
    }, [path]);
    return path ? missing : false;
}
