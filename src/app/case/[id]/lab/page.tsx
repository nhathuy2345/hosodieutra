'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Dna,
  Fingerprint,
  FlaskConical,
  Microscope,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ForensicScanner } from '@/components/game/ForensicScanner';
import { GlassCard } from '@/components/ui/GlassCard';
import { loadProgress, saveProgress } from '@/lib/progress';
import { getOrderedClues } from '@/lib/game-helpers';

interface LabTask {
  id: string;
  mode: 'fingerprint' | 'dna' | 'chemical';
  tabLabel: string;
  sampleName: string;
  forensicHint: string | null;
  targetName: string;
  matchPercent: number;
  icon: React.ElementType;
}

const DEFAULT_TASKS: LabTask[] = [
  {
    id: 'fingerprint',
    mode: 'fingerprint',
    tabLabel: 'Dấu vân tay',
    sampleName: 'Đồng hồ bỏ túi vỡ (#012)',
    forensicHint: 'Dấu vân tay còn lại trên mặt đồng hồ có thể được đối chiếu.',
    targetName: 'Trần Hùng',
    matchPercent: 98.6,
    icon: Fingerprint,
  },
  {
    id: 'dna',
    mode: 'dna',
    tabLabel: 'Xét nghiệm ADN',
    sampleName: 'Vết máu khô Kho số 4',
    forensicHint: 'Có thể lấy mẫu sinh học từ vết máu để xét nghiệm ADN.',
    targetName: 'Lê Minh',
    matchPercent: 99.4,
    icon: Dna,
  },
  {
    id: 'chemical',
    mode: 'chemical',
    tabLabel: 'Phân tích hóa chất',
    sampleName: 'Bùn trên đế giày',
    forensicHint: 'Lấy mẫu bùn bám trên đế giày để phân tích thành phần đất.',
    targetName: 'Khu vực bến cảng số 4',
    matchPercent: 96.2,
    icon: FlaskConical,
  },
];

const LAB_MODES: Array<{
  mode: 'fingerprint' | 'dna' | 'chemical';
  label: string;
  icon: React.ElementType;
}> = [
  { mode: 'fingerprint', label: 'Dấu vân tay', icon: Fingerprint },
  { mode: 'dna', label: 'Xét nghiệm ADN', icon: Dna },
  { mode: 'chemical', label: 'Phân tích hóa chất', icon: FlaskConical },
];

export default function ForensicLabPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const caseId = params?.id || 'VA-001';

  const [tasks, setTasks] = useState<LabTask[]>([]);
  const [activeTask, setActiveTask] = useState<LabTask | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [labCompleted, setLabCompleted] = useState(false);
  const [candidateNames, setCandidateNames] = useState<string[]>([]);
  const [evidenceOptions, setEvidenceOptions] = useState<
    { id: string; label: string }[]
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function initLab() {
      setLoading(true);

      const [{ data }, { data: suspects }, { data: allClues }, p] = await Promise.all([
        supabase
          .from('clues')
          .select('*')
          .eq('case_id', caseId)
          .not('forensic_match_target', 'is', null),
        supabase.from('suspects').select('name').eq('case_id', caseId),
        supabase
          .from('clues')
          .select('id, name, description, forensic_method, forensic_hint')
          .eq('case_id', caseId),
        loadProgress(caseId),
      ]);

      let loadedTasks: LabTask[] = DEFAULT_TASKS;
      if (data && data.length > 0) {
        loadedTasks = data.map((row: any, idx: number) => {
          const modeInfo =
            LAB_MODES.find((mode) => mode.mode === row.forensic_method) ||
            LAB_MODES[idx % LAB_MODES.length];
          return {
            id: row.id,
            mode: modeInfo.mode,
            tabLabel: modeInfo.label,
            sampleName: row.name || 'Mẫu vật chưa rõ',
            forensicHint: row.forensic_hint || null,
            targetName: row.forensic_match_target || 'Chưa xác định',
            matchPercent:
              typeof row.forensic_match_percent === 'number'
                ? row.forensic_match_percent
                : 95.0,
            icon: modeInfo.icon,
          };
        });
      }

      setTasks(loadedTasks);
      setActiveTask(loadedTasks[0]);

      const names = [
        ...new Set([
          ...(suspects || []).map((suspect) => suspect.name).filter(Boolean),
          ...loadedTasks.map((task) => task.targetName).filter(Boolean),
          'Không khớp hồ sơ nào',
        ]),
      ];
      setCandidateNames(names);
      const evidence = getOrderedClues(allClues || []).map((clue, clueIndex) => ({
        id: clue.id,
        label: `#${clueIndex + 1} ${clue.name || 'Vật chứng'} — ${clue.forensic_hint || clue.description || 'Không có mô tả.'}`,
      }));
      setEvidenceOptions(
        evidence.length > 0
          ? evidence
          : DEFAULT_TASKS.map((task) => ({
              id: task.id,
              label: `${task.sampleName} — Mẫu vật đang được phân tích.`,
            }))
      );

      const scanned = p.scanned_clues || [];
      setCompletedIds(scanned);
      localStorage.setItem(`lab_${caseId}`, JSON.stringify(scanned));
      if (loadedTasks.length > 0 && loadedTasks.every((t) => scanned.includes(t.id))) {
        setLabCompleted(true);
      }

      setLoading(false);
    }

    initLab();
  }, [caseId]);

  const handleComplete = async (taskId: string) => {
    if (completedIds.includes(taskId)) return;
    const updated = [...completedIds, taskId];
    setCompletedIds(updated);
    localStorage.setItem(`lab_${caseId}`, JSON.stringify(updated));

    await saveProgress(caseId, { scanned_clues: updated });

    if (tasks.length > 0 && tasks.every((t) => updated.includes(t.id))) {
      setLabCompleted(true);
      await saveProgress(caseId, { lab_done: true } as any);
      setTimeout(() => {
        router.push(`/case/${caseId}/board`);
      }, 1500);
    }
  };

  if (loading || !activeTask) {
    return (
      <div className="py-12 text-center text-sm text-slate-400">
        Đang tải mẫu vật pháp y cho vụ án {caseId}...
      </div>
    );
  }

  const doneCount = tasks.filter((t) => completedIds.includes(t.id)).length;
  const progress = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black uppercase tracking-wide text-white sm:text-2xl">
            <Microscope className="h-6 w-6 text-amber-300" />
            <span>PHÒNG PHÁP Y - PHÂN TÍCH VẬT CHỨNG</span>
          </h1>
          <p className="text-xs text-slate-400">
            Vụ án {caseId} · Tiến trình phân tích: {progress}% ({doneCount}/{tasks.length} mẫu vật)
          </p>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-900 sm:w-48">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {labCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/60 bg-emerald-950/50 px-4 py-3 text-sm font-bold text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5" />
            <span>
              Đã hoàn thành phân tích pháp y! Đang chuyển sang Bảng Manh Mối...
            </span>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/case/${caseId}/board`)}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400"
          >
            <span>Đi ngay</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Cột trái: DANH SÁCH VẬT CHỨNG CẦN PHÂN TÍCH */}
        <GlassCard className="min-w-0 space-y-2 p-3 sm:p-4 lg:col-span-3">
          <div className="mb-3 border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-amber-400">
            DANH SÁCH VẬT CHỨNG CẦN PHÂN TÍCH
          </div>
          {tasks.map((task, taskIndex) => {
            const Icon = task.icon;
            const isActive = activeTask.id === task.id;
            const isDone = completedIds.includes(task.id);

            return (
              <button
                key={task.id}
                type="button"
                onClick={() => setActiveTask(task)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-3 text-left text-xs font-bold transition ${
                  isActive
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="truncate">
                    Vật chứng #{String(taskIndex + 1).padStart(2, '0')} · {task.sampleName}
                  </span>
                </span>
                {isDone && (
                  <span className="ml-2 shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                    XONG
                  </span>
                )}
              </button>
            );
          })}
        </GlassCard>

        {/* Cột giữa: Máy phân tích pháp y */}
        <GlassCard className="min-w-0 p-3 sm:p-5 lg:col-span-6">
          <ForensicScanner
            key={activeTask.id}
            mode={activeTask.mode}
            sampleName={activeTask.sampleName}
            targetName={activeTask.targetName}
            matchPercent={activeTask.matchPercent}
            candidateNames={candidateNames}
            evidenceOptions={evidenceOptions}
            forensicHint={activeTask.forensicHint}
            correctEvidenceId={activeTask.id}
            alreadyDone={completedIds.includes(activeTask.id)}
            onComplete={() => handleComplete(activeTask.id)}
          />
        </GlassCard>

        {/* Cột phải: KẾT QUẢ KHÁM NGHIỆM PHÁP Y */}
        <GlassCard className="flex min-w-0 flex-col justify-between gap-4 p-4 lg:col-span-3">
          <div className="space-y-3">
            <div className="border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-amber-400">
              KẾT QUẢ KHÁM NGHIỆM PHÁP Y
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-[11px] font-black uppercase text-amber-300">
                BÁO CÁO #{caseId}-{String(tasks.findIndex((t) => t.id === activeTask.id) + 1).padStart(2, '0')}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {completedIds.includes(activeTask.id)
                  ? `Mẫu "${activeTask.sampleName}" đã được phân tích hoàn tất. Kết quả đối chiếu trùng khớp ${activeTask.matchPercent}% với ${activeTask.targetName}.`
                  : activeTask.forensicHint ||
                    `Thực hiện quét và đối chiếu mẫu "${activeTask.sampleName}" để xác định kết quả pháp y.`}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-center">
              <div className="text-[11px] font-bold uppercase text-slate-400">
                TIẾN TRÌNH PHÂN TÍCH
              </div>
              <div className="mt-1 text-2xl font-black text-amber-400">
                {progress}%
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-400">
                {progress === 100 ? 'HOÀN THÀNH' : 'ĐANG XỬ LÝ'}
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => router.push(`/case/${caseId}/board`)}
              className="flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 transition hover:brightness-110"
            >
              ĐỐI CHIẾU MANH MỐI
            </button>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
