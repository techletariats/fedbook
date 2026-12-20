// A few real profiles and departments as they were stored on 2026-12-20 (profiles in the shape
// after `pnpm migrate:fields`: position, employment, caseStatus), for tests. The site's data
// lives only in Firestore now, so tests use these instead.
import type { DepartmentRecord } from '@/lib/department-data';
import type { ProfileRecord } from '@/lib/profile-data';

import departments from './departments.json';
import profiles from './profiles.json';

export const fixtureProfiles = (): ProfileRecord[] =>
    structuredClone(profiles.profiles) as unknown as ProfileRecord[];

export const fixtureDepartments = (): DepartmentRecord[] =>
    structuredClone(departments.departments) as unknown as DepartmentRecord[];
