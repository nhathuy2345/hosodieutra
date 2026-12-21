'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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
  avatarUrl: string | null;
}

interface ClueInfo {
  id: string;
  name: string;
  description: string | null;
  forensicMatchTarget: string | null;
}

interface EvidenceItem {
  id: string;
  label: string;
}

const FALLBACK_SUSPECT: SuspectInfo = {
  id: 'suspect_tran_hung',
  name: 'TRẦN HÙNG',
  role: 'Kho trưởng • Nghi phạm chính',
  motive: 'Tài chính / Nợ nần',
  introLine:
    'Tôi đã nói rồi, đêm đó tôi ở nhà ngủ! Làm sao cái đồng hồ vỡ đó lại ở hiện trường được?!',
  avatarUrl: '/images/suspects/tran-hung.jpg',
};

const FALLBACK_EVIDENCE: EvidenceItem[] = [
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
    requiredClue: 'clue_watch',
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

  const [suspects, setSuspects] = useState<SuspectInfo[]>([]);
  const [selectedSuspectId, setSelectedSuspectId] = useState('');
  const [clues, setClues] = useState<ClueInfo[]>([]);
  const [usingLegacyFallback, setUsingLegacyFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [stress, setStress] = useState(0);
  const [selectedEvidence, setSelectedEvidence] = useState('');
  const [foundClueIds, setFoundClueIds] = useState<string[]>([]);
  const [credibility, setCredibility] = useState(100);
  const [dialogue, setDialogue] = useState('');
  const [askedIds, setAskedIds] = useState<string[]>([]);
  const [interrogateCompleted, setInterrogateCompleted] = useState(false);

  useEffect(() => {
    async function initInterrogate() {
      setLoading(true);
      setLoadError('');

      const [
        { data: suspectData, error: suspectError },
        { data: clueData, error: clueError },
        p,
      ] = await Promise.all([
        supabase.from('suspects').select('*').eq('case_id', caseId).order('name'),
        supabase.from('clues').select('*').eq('case_id', caseId).order('name'),
        loadProgress(caseId),
      ]);

      if (suspectError || clueError) {
        setLoadError(
          `Không đọc được hồ sơ thẩm vấn từ Supabase: ${
            suspectError?.message || clueError?.message
          }`
        );
        setLoading(false);
        return;
      }

      const loadedSuspects: SuspectInfo[] = (suspectData || [])
        .filter((row) => row.name)
        .map((row) => ({
          id: row.id,
          name: row.name,
          role: row.role || 'Chưa cập nhật vai trò',
          motive: row.motive || 'Chưa cập nhật động cơ',
          introLine: row.alibi || 'Chưa có lời khai ban đầu trong hồ sơ.',
          avatarUrl: row.avatar_url || null,
        }));
      const hasLegacyFallback =
        caseId === 'VA-001' && loadedSuspects.length === 0;
      const activeSuspects =
        loadedSuspects.length > 0
          ? loadedSuspects
          : hasLegacyFallback
            ? [FALLBACK_SUSPECT]
            : [];
      setSuspects(activeSuspects);
      setSelectedSuspectId(activeSuspects[0]?.id || '');
      setDialogue(activeSuspects[0]?.introLine || '');

      const loadedClues: ClueInfo[] = (clueData || []).map((row) => ({
        id: row.id,
        name: row.name || 'Chứng cứ',
        description: row.description || null,
        forensicMatchTarget: row.forensic_match_target || null,
      }));
      const useFallbackClues = caseId === 'VA-001' && loadedClues.length === 0;
      setClues(loadedClues);
      setUsingLegacyFallback(useFallbackClues);

      const localClues = localStorage.getItem(`clues_${caseId}`);
      const collectedClues =
        p.found_clues?.length
          ? p.found_clues
          : localClues
            ? (JSON.parse(localClues) as string[])
            : [];
      setFoundClueIds(collectedClues);
      const savedQuestions = localStorage.getItem(`interrogate_asked_${caseId}`);
      if (savedQuestions) setAskedIds(JSON.parse(savedQuestions));

      const evidence = loadedClues.length
        ? loadedClues.map(({ id, name }) => ({ id, label: name }))
        : useFallbackClues
          ? FALLBACK_EVIDENCE
          : [];
      setSelectedEvidence(
        evidence.find((item) => collectedClues.includes(item.id))?.id ||
          evidence[0]?.id ||
          ''
      );

      if (p.stress_level > 0) {
        setStress(p.stress_level);
        if (p.stress_level >= 100) {
          setInterrogateCompleted(true);
        }
      }
      setLoading(false);
    }

    initInterrogate();
  }, [caseId]);

  const suspect =
    suspects.find((item) => item.id === selectedSuspectId) || suspects[0] || null;
  const evidenceList: EvidenceItem[] = clues.length
    ? clues.map(({ id, name }) => ({ id, label: name }))
    : usingLegacyFallback
      ? FALLBACK_EVIDENCE
      : [];
  const relevantClues = suspect
    ? clues.filter(
        (clue) =>
          !clue.forensicMatchTarget ||
          clue.forensicMatchTarget.trim().toLocaleLowerCase() ===
            suspect.name.trim().toLocaleLowerCase()
      )
    : [];
  const questions: QuestionOption[] = usingLegacyFallback && clues.length === 0
    ? FALLBACK_QUESTIONS
    : relevantClues.slice(0, 3).map((clue, index, relevant) => ({
        id: `q-${suspect?.id}-${clue.id}`,
        label: [
          'ĐỐI CHẤT VẬT CHỨNG',
          'ĐỐI CHIẾU LỜI KHAI',
          'LÀM RÕ MÂU THUẪN',
        ][index],
        detail:
          clue.description ||
          `Hãy giải thích vật chứng "${clue.name}" trong hồ sơ vụ án.`,
        requiredClue: clue.id,
        stressDelta: Math.floor(90 / relevant.length),
        reply: clue.forensicMatchTarget
          ? `Kết quả đối chiếu "${clue.name}" cần được làm rõ trong lời khai.`
          : `Tôi cần giải thích vì sao "${clue.name}" xuất hiện trong hồ sơ.`,
      }));

  const handleAsk = async (q: QuestionOption) => {
    if (askedIds.includes(q.id)) {
      setDialogue(q.reply);
      return;
    }

    if (!foundClueIds.includes(selectedEvidence)) {
      setDialogue('Chưa thể đối chất bằng vật chứng chưa được thu thập tại hiện trường.');
      return;
    }

    if (q.requiredClue && q.requiredClue !== selectedEvidence) {
      setCredibility((value) => Math.max(0, value - 20));
      setDialogue(
        'Đối tượng bác bỏ lập luận vì chứng cứ không liên quan trực tiếp. Hãy ghép đúng vật chứng với câu hỏi trước khi tiếp tục.'
      );
      return;
    }

    const bonus = q.requiredClue ? 10 : 0;
    const nextStress = Math.min(100, stress + q.stressDelta + bonus);

    setStress(nextStress);
    const updatedAskedIds = [...askedIds, q.id];
    setAskedIds(updatedAskedIds);
    localStorage.setItem(`interrogate_asked_${caseId}`, JSON.stringify(updatedAskedIds));
    setCredibility((value) => Math.min(100, value + 5));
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

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-400">
        Đang tải hồ sơ nghi phạm và vật chứng của vụ án {caseId} từ Supabase...
      </div>
    );
  }

  if (loadError) {
    return (
      <GlassCard className="space-y-3 border-rose-500/40 p-5">
        <p role="alert" className="text-sm font-semibold text-rose-300">
          {loadError}
        </p>
        <Link href={`/case/${caseId}/scene`} className="text-xs font-bold text-amber-300 underline">
          Quay lại hiện trường
        </Link>
      </GlassCard>
    );
  }

  if (!suspect) {
    return (
      <GlassCard className="space-y-3 border-amber-500/30 p-5">
        <h1 className="text-lg font-black text-white">
          Chưa có hồ sơ nghi phạm cho vụ án {caseId}
        </h1>
        <p className="text-sm text-slate-300">
          Bước thẩm vấn chỉ hiển thị nghi phạm đã lưu trong Supabase. Hãy bổ sung hồ sơ nghi phạm trong Admin hoặc phân tích và lưu lại vụ án bằng AI Import.
        </p>
        <Link href="/home" className="inline-flex text-xs font-bold text-amber-300 underline">
          Về trang chủ
        </Link>
      </GlassCard>
    );
  }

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
          <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-slate-400">
            <span>ĐỘ TIN CẬY LỜI KHAI</span>
            <span>{credibility}%</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-cyan-400 transition-all duration-300"
              style={{ width: `${credibility}%` }}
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
          {suspects.length > 1 && (
            <GlassCard className="space-y-2 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Hồ sơ nghi phạm trong vụ án
              </div>
              <div className="flex flex-wrap gap-2">
                {suspects.map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => {
                      setSelectedSuspectId(candidate.id);
                      setDialogue(candidate.introLine);
                      const matchingClue = clues.find(
                        (clue) =>
                          clue.forensicMatchTarget?.trim().toLocaleLowerCase() ===
                          candidate.name.trim().toLocaleLowerCase()
                      );
                      if (matchingClue) setSelectedEvidence(matchingClue.id);
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
                      suspect.id === candidate.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:border-amber-400/60'
                    }`}
                  >
                    {candidate.name}
                  </button>
                ))}
              </div>
            </GlassCard>
          )}

          <GlassCard className="space-y-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-600 bg-slate-800">
                {suspect.avatarUrl ? (
                  <img
                    src={suspect.avatarUrl}
                    alt={suspect.name}
                    className="h-full w-full rounded-xl object-cover"
                  />
                ) : (
                  <User className="h-8 w-8 text-slate-300" />
                )}
              </div>
              <div>
                <h2 className="text-base font-black text-white">{suspect.name}</h2>
                <p className="text-xs text-slate-400">{suspect.role}</p>
              </div>
            </div>
            <div className="space-y-1 border-t border-slate-700/70 pt-3 text-xs">
              <div>
                Trạng thái:{' '}
                <span className="font-bold text-amber-300">
                  {isConfessed ? 'Đã khai nhận' : 'Đang đối chất'}
                </span>
              </div>
              <div>
                Động cơ: <span className="font-bold text-amber-300">{suspect.motive}</span>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-4">
            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Chọn chứng cứ đối chất
            </div>
            {evidenceList.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
              {evidenceList.map((ev) => {
                const active = selectedEvidence === ev.id;
                const collected = foundClueIds.includes(ev.id);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    disabled={!collected}
                    onClick={() => setSelectedEvidence(ev.id)}
                    className={`rounded-lg border px-2 py-3 text-center text-[11px] font-bold transition ${
                      !collected
                        ? 'cursor-not-allowed border-slate-800 bg-slate-950/60 text-slate-600'
                        : active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {ev.label}
                    {!collected && (
                      <span className="mt-1 block text-[9px] uppercase">Chưa thu thập</span>
                    )}
                  </button>
                );
              })}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-slate-400">
                Hồ sơ này chưa có vật chứng trong Supabase để dùng đối chất.
              </p>
            )}
          </GlassCard>

          {foundClueIds.length === 0 && (
            <GlassCard className="space-y-2 border-rose-500/40 p-4 text-xs text-rose-200">
              <p>Cần thu thập vật chứng trước khi đối chất. Nếu không, nghi phạm sẽ bác bỏ lập luận.</p>
              <Link
                href={`/case/${caseId}/scene`}
                className="inline-flex font-bold text-amber-300 underline underline-offset-2"
              >
                Quay lại hiện trường
              </Link>
            </GlassCard>
          )}
        </div>

        <div className="flex flex-col justify-between gap-4 lg:col-span-8">
          <div className="space-y-3">
            {questions.length > 0 ? (
              questions.map((q) => {
                const isLocked = Boolean(q.requiredClue && !foundClueIds.includes(q.requiredClue));
                const wasAsked = askedIds.includes(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleAsk(q)}
                    disabled={isLocked || wasAsked || isConfessed}
                    className={`w-full rounded-xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${
                      wasAsked
                        ? 'border-emerald-500/40 bg-emerald-950/20'
                        : 'border-slate-600/60 bg-slate-900/75 hover:border-amber-400/70 hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                        {q.label}
                      </span>
                      <span className="text-[9px] font-bold uppercase text-slate-400">
                        {wasAsked ? 'Đã hỏi' : isLocked ? 'Thiếu vật chứng' : 'Chọn chứng cứ trước'}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-slate-200">{q.detail}</div>
                  </button>
                );
              })
            ) : (
              <GlassCard className="border-amber-500/30 p-4 text-sm text-slate-300">
                Hồ sơ chưa có chứng cứ liên quan đến nghi phạm này. Hãy chọn nghi phạm khác hoặc bổ sung manh mối trong hồ sơ vụ án.
              </GlassCard>
            )}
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
