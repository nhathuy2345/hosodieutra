import { GameplayScriptEditor } from '@/components/admin/GameplayScriptEditor';

export default async function AdminGameplayScriptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GameplayScriptEditor caseId={id} />;
}
