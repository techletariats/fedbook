import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DepartmentView } from '@/components/department-view';
import {
    departmentPath,
    findDepartment,
    listDepartments,
} from '@/lib/departments';
import { getDepartmentRows, getProfiles } from '@/lib/profile-store';
import { locationLabel } from '@/lib/profiles';
import { SITE_NAME } from '@/lib/site';

// Built ahead for every department at build time. One that arrives later with a new profile in
// Firestore is rendered on its first visit; anything else is a 404.
export const dynamicParams = true;
export const revalidate = 3600;

export async function generateStaticParams() {
    return listDepartments(await getProfiles(), await getDepartmentRows()).map(
        ({ id }) => ({ id })
    );
}

export async function generateMetadata(
    props: PageProps<'/departments/[id]'>
): Promise<Metadata> {
    const { id } = await props.params;
    const department = findDepartment(
        await getProfiles(),
        id,
        await getDepartmentRows()
    );
    if (!department) return {};
    const place = locationLabel(department);
    const title = department.name;
    const description = `${department.name}${place ? ` (${place})` : ''} on Fedbook: official links, news, and the profiles of people from this department.`;
    return {
        title,
        description,
        alternates: { canonical: departmentPath(department.name) },
        // Setting openGraph replaces the layout's, so the name and picture are repeated.
        openGraph: {
            type: 'website',
            siteName: SITE_NAME,
            title,
            description,
            images: ['/opengraph-image.jpg'],
        },
    };
}

export default async function DepartmentPage(
    props: PageProps<'/departments/[id]'>
) {
    const { id } = await props.params;
    const department = findDepartment(
        await getProfiles(),
        id,
        await getDepartmentRows()
    );
    if (!department) notFound();
    return <DepartmentView department={department} />;
}
