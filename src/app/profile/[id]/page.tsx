import { notFound, permanentRedirect } from 'next/navigation';

import { getProfile } from '@/lib/profile-store';
import { profilePath } from '@/lib/profiles';

// Profiles moved from /profile/<id> to /<role>/<id> on 2026-12-02. Shared links keep working:
// this sends them on with a 308, for any published profile.
export const revalidate = 3600;

export default async function OldProfileAddress(
    props: PageProps<'/profile/[id]'>
) {
    const { id } = await props.params;
    const profile = await getProfile(id);
    if (!profile) notFound();
    permanentRedirect(profilePath(profile));
}
