'use client';

import { useParams } from 'next/navigation';
import { ScriptedInterrogation } from '@/components/game/ScriptedInterrogation';

export default function InterrogatePage() {
  const params = useParams<{ id: string }>();
  const caseId = params?.id || '';

  return <ScriptedInterrogation caseId={caseId} />;
}
