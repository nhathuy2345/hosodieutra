import { redirect } from 'next/navigation';

export default async function SurveillancePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/case/${id}/scene?view=cctv`);
}
