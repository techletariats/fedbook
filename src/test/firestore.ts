// Helpers for tests that talk to a fake Firestore.
import { vi } from 'vitest';

import { recordToFields } from '@/lib/firestore-profiles';
import { documentName, type FirestoreDocument } from '@/lib/firestore-rest';
import type { ProfileRecord } from '@/lib/profile-data';
import type { Meta } from '@/lib/publication';

export const target = { projectId: 'demo-project', databaseId: '(default)' };

export const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status });

export const profileDoc = (
    profile: ProfileRecord,
    meta: Partial<Meta> = {}
): FirestoreDocument => ({
    name: documentName(target, `profiles/${profile.id}`),
    fields: recordToFields(profile, meta),
});

export const published = (order: number): Partial<Meta> => ({
    publishStatus: 'published',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    publishedAt: '2026-12-01T00:00:00.000Z',
    order,
});

/** A fetch that answers each call in turn. */
export const fetchSequence = (...responses: Response[]) => {
    const fn = vi.fn();
    for (const r of responses) fn.mockResolvedValueOnce(r);
    return fn;
};
