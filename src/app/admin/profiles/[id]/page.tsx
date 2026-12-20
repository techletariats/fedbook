import { ProfileReview } from '@/components/admin/profile-review';

export default async function AdminProfilePage(
    props: PageProps<'/admin/profiles/[id]'>
) {
    const { id } = await props.params;
    return <ProfileReview id={id} />;
}
