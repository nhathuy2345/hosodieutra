'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MessageSquareWarning,
  User,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  loadProgress,
  saveProgress,
  claimRewardOnce,
} from '@/lib/progress';

interface QuestionOption {
  id: string;
  label: string;
  detail: string;
  requiredClue?: string;
  stressDelta: number;
  reply: string;
}

interface SuspectInfo {
  id: string;
  name: string;
  role: string;
  motive: string;
  introLine: string;
}

const FALLBACK_SUSPECT: SuspectInfo = {
  id: 'suspect_tran_hung',
  name: 'TRẦN HÙNG',
  role: 'Kho trưởng • Nghi phạm chính',
  motive: 'Tài chính / Nợ nần',
  introLine:
    'Tôi đã nói rồi, đêm đó tôi ở nhà ngủ! Làm sao cái đồng hồ vỡ đó lại ở hiện trường được?!',
};

const FALLBACK_EVIDENCE = [
  { id: 'clue_watch', label: 'Đồng hồ bỏ túi' },
  { id: 'clue_mud_print', label: 'Vết giày bùn' },
  { id: 'clue_key', label: 'Chìa khóa vạn năng' },
];

const FALLBACK_QUESTIONS: QuestionOption[] = [
  {
    id: 'q1',
    label: 'ĐỐI CHẤT BẰNG CHỨNG: ĐỒNG HỒ BỊ VỠ',
    detail: 'Tại sao vết nứt và dấu vân tay của anh lại khớp với giờ chết 23:15?',
    requiredClue: 'clue_watch',
    stressDelta: 40,
    reply: 'Khoan đã... tôi chỉ vô tình làm rơi khi kiểm kho buổi chiều thôi! Không thể nào!',
  },
  {
    id: 'q2',
    label: 'ĐÁNH VÀO TÂM LÝ',
    detail: 'Ai đã thấy anh ở cổng bến cảng lúc 23:10?',
    stressDelta: 30,
    reply: 'Tôi... tôi có quay lại lấy sổ sách, nhưng lúc đó chưa có chuyện gì xảy ra cả.',
  },
  {
    id: 'q3',
    label: 'CHỈ RA MÂU THUẪN',
    detail: 'Lời khai của bảo vệ không khớp với vết giày bùn tại Kho số 4.',
    requiredClue: 'clue_mud_print',
    stressDelta: 35,
    reply: 'Được rồi! Tôi có vào Kho số 4 cãi nhau với Lê Minh... tôi không cố ý!',
  },
];

export default function InterrogatePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const caseId = params?.id || 'VA-001';

  const [suspect, setSuspect] = useState<SuspectInfo>(FALLBACK_SUSPECT);
  const [evidenceList, setEvidenceList] = useState(FALLBACK_EVIDENCE);
  const [questions, setQuestions] = useState<QuestionOption[]>(FALLBACK_QUESTIONS);
  const [stress, setStress] = useState(25);
  const [selectedEvidence, setSelectedEvidence] = useState<string>('clue_watch');
  const [dialogue, setDialogue] = useState(FALLBACK_SUSPECT.introLine);
  const [askedIds, setAskedIds] = useState<string[]>([]);
  const [interrogateCompleted, setInterrogateCompleted] = useState(false);

  useEffect(() => {
    async function initInterrogate() {
      const [{ data: suspectData }, { data: clueData }, p] = await Promise.all([
        supabase.from('suspects').select('*').eq('case_id', caseId),
        supabase.from('clues').select('*').eq('case_id', caseId),
        loadProgress(caseId),
      ]);

      let activeSuspect = FALLBACK_SUSPECT;
      if (suspectData && suspectData.length > 0) {
        const s = suspectData[0];
        activeSuspect = {
          id: s.id,
          name: (s.name || 'NGHI PHẠM').toUpperCase(),
          role: s.role || 'Nghi phạm chính',
          motive: s.motive || 'Chưa rõ động cơ',
          introLine:
            s.alibi ||
            s.statement ||
            'Tôi không liên quan gì đến vụ án này! Các người có bằng chứng gì không?',
        };
      }
      setSuspect(activeSuspect);
      setDialogue(activeSuspect.introLine);

      if (clueData && clueData.length > 0) {
        const evList = clueData.slice(0, 3).map((c: any) => ({
          id: c.id,
          label: c.name || 'Chứng cứ',
        }));
        setEvidenceList(evList);
        setSelectedEvidence(evList[0].id);

        const dynamicQuestions: QuestionOption[] = clueData
          .slice(0, 3)
          .map((c: any, idx: number) => ({
            id: `q-${c.id}`,
            label: `ĐỐI CHẤT: ${(c.name || 'CHỨNG CỨ').toUpperCase()}`,
            detail:
              c.description ||
              `Anh giải thích thế nào về "${c.name}" được tìm thấy tại hiện trường?`,
            requiredClue: c.id,
            stressDelta: idx === 0 ? 40 : 35,
            reply:
              idx === 2
                ? `Được rồi! Tôi nhận tội... ${c.name} đúng là có liên quan đến tôi!`
                : `Khoan đã... tôi không biết tại sao ${c.name} lại ở đó! Đừng ép tôi!`,
          }));
        setQuestions(dynamicQuestions);
      }

      if (p.stress_level > 0) {
        setStress(p.stress_level);
        if (p.stress_level >= 100) {
          setInterrogateCompleted(true);
        }
      }
    }

    initInterrogate();
  }, [caseId]);

  const handleAsk = async (q: QuestionOption) => {
    if (askedIds.includes(q.id)) {
      setDialogue(q.reply);
      return;
    }

    const bonus = q.requiredClue && q.requiredClue === selectedEvidence ? 10 : 0;
    const nextStress = Math.min(100, stress + q.stressDelta + bonus);

    setStress(nextStress);
    setAskedIds([...askedIds, q.id]);
    setDialogue(q.reply);

    await saveProgress(caseId, { stress_level: nextStress });

    if (nextStress >= 100) {
      setInterrogateCompleted(true);
      await saveProgress(caseId, { interrogate_done: true } as any);
      await claimRewardOnce(`${caseId}:interrogate:confess`, 0, 20);
      setTimeout(() => {
        router.push(`/case/${caseId}/timeline`);
      }, 1500);
    }
  };

  const isConfessed = stress >= 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black uppercase tracking-wide text-white">
            <MessageSquareWarning className="h-6 w-6 text-amber-400" />
            <span>Thẩm vấn nghi phạm • {caseId}</span>
          </h1>
          <p className="text-xs text-slate-400">
            Mục tiêu: Chọn đúng chứng cứ và chiến thuật để buộc đối tượng khai nhận sự thật.
          </p>
        </div>

        <GlassCard className="w-full max-w-sm px-4 py-2.5">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
            <span className="text-slate-300">MỨC ĐỘ CĂNG THẲNG: {stress}%</span>
            {isConfessed ? (
              <span className="flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> ĐÃ THÚ TỘI
              </span>
            ) : stress >= 75 ? (
              <span className="flex items-center gap-1 text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5" /> SẮP TIẾT LỘ
              </span>
            ) : null}
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 transition-all duration-500"
              style={{ width: `${stress}%` }}
            />
          </div>
        </GlassCard>
      </div>

      {interrogateCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/60 bg-emerald-950/50 px-4 py-3 text-sm font-bold text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5" />
            <span>
              Nghi phạm đã thú tội! Đang chuyển sang bước Tái Hiện Vụ Án...
            </span>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/case/${caseId}/timeline`)}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400"
          >
            <span>Đi ngay</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <GlassCard className="space-y-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-600 bg-slate-800">
                <User className="h-8 w-8 text-slate-300" />
              </div>
              <div>
                <h2 className="text-base font-black text-white">{suspect.name}</h2>
                <p className="text-xs text-slate-400">{suspect.role}</p>
              </div>
            </div>
            <div className="space-y-1 border-t border-slate-700/70 pt-3 text-xs">
              <div>
                Khả nghi: <span className="font-bold text-rose-400">Cao</span>
              </div>
              <div>
                Động cơ: <span className="font-bold text-amber-300">{suspect.motive}</span>
              </div>
              <div>
                Thái độ:{' '}
                <span className={`font-bold ${isConfessed ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {isConfessed ? 'Suy sụp & Nhận tội' : 'Chối tội'}
                </span>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-4">
            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Chọn chứng cứ đối chất
            </div>
            <div className="grid grid-cols-3 gap-2">
              {evidenceList.map((ev) => {
                const active = selectedEvidence === ev.id;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEvidence(ev.id)}
                    className={`rounded-lg border px-2 py-3 text-center text-[11px] font-bold transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {ev.label}
                  </button>
                );
              })}
            </div>
          </GlassCard>
        </div>

        <div className="flex flex-col justify-between gap-4 lg:col-span-8">
          <div className="space-y-3">
            {questions.map((q) => {
              const isHighlight = q.requiredClue && q.requiredClue === selectedEvidence;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => handleAsk(q)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    isHighlight
                      ? 'border-amber-400 bg-amber-500/15 hover:bg-amber-500/25'
                      : 'border-slate-600/60 bg-slate-900/75 hover:border-slate-400 hover:bg-slate-800/80'
                  }`}
                >
                  <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                    {q.label}
                  </div>
                  <div className="mt-1 text-sm text-slate-200">{q.detail}</div>
                </button>
              );
            })}
          </div>

          <GlassCard className="border-amber-500/40 bg-slate-950/90 p-5">
            <div className="text-xs font-black uppercase tracking-widest text-amber-400">
              Lời khai của {suspect.name}:
            </div>
            <p className="mt-2 text-base italic leading-relaxed text-slate-100">
              &ldquo;{dialogue}&rdquo;
            </p>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
