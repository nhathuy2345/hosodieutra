'use client';

import React, { useEffect, useState } from 'react';
import { loadProgress } from '@/lib/progress';

export function CaseProgressBar({ caseId }: { caseId: string }) {
  const [progressPercent, setProgressPercent] = useState(0);

  useEffect(() => {
    loadProgress(caseId).then((p) => setProgressPercent(p.progress_percent));
  }, [caseId]);

  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full border border-slate-700 bg-slate-800">
        <div
          className="h-full bg-gradient-to-r from-amber-600 to-amber-300 transition-all duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
      <span className="text-xs font-bold text-amber-300">{progressPercent}%</span>
    </div>
  );
}
