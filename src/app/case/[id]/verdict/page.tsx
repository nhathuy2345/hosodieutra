'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CheckCircle2, Gavel, RotateCcw } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { GlassCard } from '@/components/ui/GlassCard';
import { getOrCreatePlayerId, loadProgress, saveProgress } from '@/lib/progress';

interface Suspect {
  id: string;
  name: string;
  role: string | null;
}

interface Clue {
  id: string;
  name: string;
}

interface VerdictResult {
  outcome: 'wrong' | 'incomplete' | 'proven';
  score: number;
  title: string;
  body: string;
}

export default function VerdictPage() {
  const params = useParams<{ id: string }>();
  const caseId = params?.id || '';
  const [caseTitle, setCaseTitle] = useState('');
  const [suspects, setSuspects] = useState<Suspect[]>([]);
  const [clues, setClues] = useState<Clue[]>([]);
  const [foundClueIds, setFoundClueIds] = useState<string[]>([]);
  const [selectedSuspectId, setSelectedSuspectId] = useState('');
  const [selectedClueIds, setSelectedClueIds] = useState<string[]>([]);
  const [result, setResult] = useState<VerdictResult | null>(null);
  const [verdictStress, setVerdictStress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const playerId = getOrCreatePlayerId();

    async function load() {
      setLoading(true);
      setError('');
      const [caseResult, suspectResult, clueResult, progress] = await Promise.all([
        supabase.from('cases').select('title').eq('id', caseId).maybeSingle(),
        supabase.from('suspects').select('id, name, role').eq('case_id', caseId).order('name'),
        supabase.from('clues').select('id, name').eq('case_id', caseId).order('name'),
        loadProgress(caseId),
      ]);

      const queryError = caseResult.error || suspectResult.error || clueResult.error;
      if (queryError) {
        if (active) setError(`Không tải được hồ sơ từ Supabase: ${queryError.message}`);
        if (active) setLoading(false);
        return;
      }

      if (active) {
        setCaseTitle(caseResult.data?.title || caseId);
        setSuspects((suspectResult.data || []) as Suspect[]);
        setClues((clueResult.data || []) as Clue[]);
        setFoundClueIds(progress.found_clues || []);
        setVerdictStress(progress.verdict_stress || 0);
        const previous = localStorage.getItem(`case_verdict_${caseId}_${playerId}`);
        if (previous) {
          try {
            const parsed: unknown = JSON.parse(previous);
            if (
              parsed &&
              typeof parsed === 'object' &&
              'outcome' in parsed &&
              'score' in parsed &&
              'title' in parsed &&
              'body' in parsed
            ) {
              setResult(parsed as VerdictResult);
            }
          } catch {
            localStorage.removeItem(`case_verdict_${caseId}_${playerId}`);
          }
        }
        setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [caseId]);

  const toggleClue = (clueId: string) => {
    setSelectedClueIds((current) =>
      current.includes(clueId)
        ? current.filter((id) => id !== clueId)
        : [...current, clueId]
    );
    setResult(null);
  };

  const handleVerdict = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    let askedQuestionIds: string[] = [];
    const askedStorage = localStorage.getItem(
      `interrogation_${caseId}_${getOrCreatePlayerId()}`
    );
    if (askedStorage) {
      try {
        const parsed: unknown = JSON.parse(askedStorage);
        if (Array.isArray(parsed)) {
          askedQuestionIds = parsed
            .filter(
              (item) =>
                item &&
                typeof item === 'object' &&
                'questionId' in item &&
                typeof item.questionId === 'string'
            )
            .map((item) => item.questionId);
        }
      } catch {
        askedQuestionIds = [];
      }
    }

    try {
      const response = await fetch('/api/gameplay-verdict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseId,
          playerId: getOrCreatePlayerId(),
          suspectId: selectedSuspectId,
          selectedClueIds,
          askedQuestionIds,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Không thể xác nhận kết luận.');
      setResult(payload as VerdictResult);
      if (typeof payload.verdictStress === 'number') {
        setVerdictStress(payload.verdictStress);
        await saveProgress(caseId, { verdict_stress: payload.verdictStress });
      }
      localStorage.setItem(
        `case_verdict_${caseId}_${getOrCreatePlayerId()}`,
        JSON.stringify(payload)
      );
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Không thể xác nhận kết luận.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p className="py-12 text-center text-sm text-slate-400">Đang mở hồ sơ kết luận...</p>;
  }

  if (error && !suspects.length) {
    return (
      <GlassCard className="p-5">
        <p role="alert" className="text-sm text-rose-200">{error}</p>
      </GlassCard>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-black uppercase text-white">
          <Gavel className="h-6 w-6 text-amber-400" />
          Kết luận vụ án • {caseTitle}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          Chọn người chịu trách nhiệm và những chứng cứ bạn sẽ trình bày. Điểm số
          tính cả liên kết đã xác nhận, lời khai đã mở và trục thời gian.
        </p>
        <div className="mt-3 flex items-center gap-3 rounded-lg border border-rose-500/25 bg-rose-950/20 px-3 py-2 text-xs">
          <span className="font-bold text-rose-200">Áp lực điều tra</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
            <span
              className="block h-full rounded-full bg-rose-500 transition-all"
              style={{ width: `${verdictStress}%` }}
            />
          </span>
          <span className="font-black text-rose-200">{verdictStress}/100</span>
          <span className="hidden text-slate-400 sm:inline">
            Kết luận chưa đủ căn cứ làm giảm tối đa 10 điểm.
          </span>
        </div>
      </header>

      {!suspects.length ? (
        <GlassCard className="p-5 text-sm text-slate-300">
          Vụ án chưa có nghi phạm để kết luận. Hãy bổ sung hồ sơ trong Admin.
        </GlassCard>
      ) : (
        <form onSubmit={handleVerdict} className="space-y-5">
          <GlassCard className="space-y-3 p-5">
            <h2 className="text-sm font-black uppercase text-amber-200">
              Ai chịu trách nhiệm?
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {suspects.map((suspect) => (
                <label
                  key={suspect.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${
                    selectedSuspectId === suspect.id
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-slate-700 bg-slate-950/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="verdict-suspect"
                    value={suspect.id}
                    checked={selectedSuspectId === suspect.id}
                    onChange={() => {
                      setSelectedSuspectId(suspect.id);
                      setResult(null);
                    }}
                    className="mt-1 accent-amber-400"
                  />
                  <span>
                    <span className="block font-bold text-white">{suspect.name}</span>
                    <span className="mt-1 block text-xs text-slate-400">
                      {suspect.role || 'Nghi phạm'}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </GlassCard>

          <GlassCard className="space-y-3 p-5">
            <h2 className="text-sm font-black uppercase text-cyan-200">
              Chọn chứng cứ trình bày
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {clues.map((clue) => {
                const collected = foundClueIds.includes(clue.id);
                return (
                  <label
                    key={clue.id}
                    className={`flex items-center gap-3 rounded-lg border p-3 text-sm ${
                      collected
                        ? 'border-slate-700 bg-slate-950/60 text-slate-200'
                        : 'cursor-not-allowed border-slate-800 bg-slate-950/30 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedClueIds.includes(clue.id)}
                      disabled={!collected}
                      onChange={() => toggleClue(clue.id)}
                      className="accent-cyan-400"
                    />
                    <span>
                      {clue.name}
                      {!collected && (
                        <span className="mt-1 block text-[10px] uppercase">
                          Chưa thu thập
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          </GlassCard>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-950/30 p-3 text-sm text-rose-200">
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={!selectedSuspectId || submitting}
              className="rounded-lg bg-amber-500 px-5 py-3 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {submitting ? 'Đang đối chiếu hồ sơ...' : 'Xác nhận kết luận'}
            </button>
            <Link
              href={`/case/${caseId}/scene`}
              className="rounded-lg border border-slate-700 px-4 py-3 text-xs font-bold text-slate-200 hover:bg-slate-800"
            >
              Điều tra tiếp
            </Link>
          </div>
        </form>
      )}

      {result && (
        <GlassCard
          className={`space-y-3 border p-5 ${
            result.outcome === 'proven'
              ? 'border-emerald-500/50 bg-emerald-950/20'
              : result.outcome === 'incomplete'
                ? 'border-amber-500/50 bg-amber-950/20'
                : 'border-rose-500/50 bg-rose-950/20'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-black text-white">
              {result.outcome === 'proven' && <CheckCircle2 className="h-5 w-5 text-emerald-300" />}
              {result.title}
            </h2>
            <span className="text-sm font-black text-amber-200">{result.score}/100</span>
          </div>
          <p className="text-sm leading-relaxed text-slate-200">{result.body}</p>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setSelectedClueIds([]);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Thử kết luận khác
          </button>
        </GlassCard>
      )}
    </div>
  );
}
