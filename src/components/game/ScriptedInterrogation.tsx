'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MessageSquareWarning, User } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  CaseGameplayPublicScript,
  InterrogationQuestion,
  parseCaseGameplayPublicScript,
} from '@/lib/case-gameplay';
import {
  claimRewardOnce,
  getOrCreatePlayerId,
  loadProgress,
  saveProgress,
} from '@/lib/progress';

interface Suspect {
  id: string;
  name: string;
  role: string | null;
  motive: string | null;
  avatar_url: string | null;
}

interface Clue {
  id: string;
  name: string;
}

interface AskedQuestion {
  suspectId: string;
  questionId: string;
  response: string;
}

function readAskedQuestions(storageKey: string): AskedQuestion[] {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return [];

  try {
    const parsed: unknown = JSON.parse(saved);
    if (
      Array.isArray(parsed) &&
      parsed.every(
        (item) =>
          item &&
          typeof item.suspectId === 'string' &&
          typeof item.questionId === 'string' &&
          typeof item.response === 'string'
      )
    ) {
      return parsed;
    }
  } catch {
    localStorage.removeItem(storageKey);
  }
  return [];
}

export function ScriptedInterrogation({ caseId }: { caseId: string }) {
  const [script, setScript] = useState<CaseGameplayPublicScript | null>(null);
  const [suspects, setSuspects] = useState<Suspect[]>([]);
  const [clues, setClues] = useState<Clue[]>([]);
  const [foundClueIds, setFoundClueIds] = useState<string[]>([]);
  const [askedQuestions, setAskedQuestions] = useState<AskedQuestion[]>([]);
  const [selectedSuspectId, setSelectedSuspectId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    const playerId = getOrCreatePlayerId();
    const storageKey = `interrogation_${caseId}_${playerId}`;

    async function load() {
      setLoading(true);
      setLoadError('');

      try {
        const [scriptResponse, suspectResult, clueResult, progress] =
          await Promise.all([
            fetch(`/api/gameplay-script?caseId=${encodeURIComponent(caseId)}`, {
              cache: 'no-store',
            }),
            supabase
              .from('suspects')
              .select('id, name, role, motive, avatar_url')
              .eq('case_id', caseId)
              .order('name'),
            supabase.from('clues').select('id, name').eq('case_id', caseId),
            loadProgress(caseId),
          ]);

        const scriptResult = await scriptResponse.json();
        if (!scriptResponse.ok) {
          throw new Error(scriptResult.error || 'Không thể tải kịch bản thẩm vấn.');
        }
        if (suspectResult.error || clueResult.error) {
          throw new Error(
            `Không thể tải dữ liệu từ Supabase: ${
              suspectResult.error?.message || clueResult.error?.message
            }`
          );
        }

        const parsedScript = parseCaseGameplayPublicScript(scriptResult.script);
        if (!parsedScript) throw new Error('Kịch bản thẩm vấn có định dạng không hợp lệ.');

        const loadedSuspects = (suspectResult.data || []) as Suspect[];
        const scriptSuspectIds = new Set(
          parsedScript.interrogations.map(({ suspect_id }) => suspect_id)
        );
        const activeSuspects = loadedSuspects.filter((suspect) =>
          scriptSuspectIds.has(suspect.id)
        );
        if (activeSuspects.length !== scriptSuspectIds.size) {
          throw new Error('Kịch bản có nghi phạm chưa được khai báo trong hồ sơ vụ án.');
        }

        const localClues = localStorage.getItem(`clues_${caseId}`);
        const localFound = localClues ? (JSON.parse(localClues) as unknown) : [];
        const found =
          progress.found_clues?.length > 0
            ? progress.found_clues
            : Array.isArray(localFound)
              ? localFound.filter((id): id is string => typeof id === 'string')
              : [];

        if (!active) return;
        setScript(parsedScript);
        setSuspects(activeSuspects);
        setClues((clueResult.data || []) as Clue[]);
        setFoundClueIds(found);
        setAskedQuestions(readAskedQuestions(storageKey));
        setSelectedSuspectId(activeSuspects[0]?.id || '');
      } catch (error) {
        if (!active) return;
        setLoadError(
          error instanceof Error ? error.message : 'Không thể tải nội dung thẩm vấn.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [caseId]);

  const suspectScripts = useMemo(
    () => script?.interrogations.find(({ suspect_id }) => suspect_id === selectedSuspectId),
    [script, selectedSuspectId]
  );
  const askedForSuspect = askedQuestions.filter(
    (item) => item.suspectId === selectedSuspectId
  );
  const askedIds = new Set(askedForSuspect.map(({ questionId }) => questionId));
  const clueNames = new Map(clues.map((clue) => [clue.id, clue.name]));
  const availableQuestions: InterrogationQuestion[] =
    suspectScripts?.questions.filter(
      (question) =>
        !askedIds.has(question.id) &&
        question.unlocks_after.every((questionId) => askedIds.has(questionId))
    ) || [];

  const handleAsk = async (question: InterrogationQuestion) => {
    if (!question.required_clue_ids.every((id) => foundClueIds.includes(id))) return;
    const nextAsked = [
      ...askedQuestions,
      {
        suspectId: selectedSuspectId,
        questionId: question.id,
        response: question.response,
      },
    ];
    setAskedQuestions(nextAsked);
    localStorage.setItem(
      `interrogation_${caseId}_${getOrCreatePlayerId()}`,
      JSON.stringify(nextAsked)
    );

    const allQuestionIds =
      script?.interrogations.flatMap(({ questions }) =>
        questions.map(({ id }) => id)
      ) || [];
    if (
      allQuestionIds.length > 0 &&
      allQuestionIds.every((id) => nextAsked.some((item) => item.questionId === id))
    ) {
      await saveProgress(caseId, { stress_level: 100 });
      await claimRewardOnce(`${caseId}:interrogate:confess`);
    }
  };

  if (loading) {
    return <p className="py-12 text-center text-sm text-slate-400">Đang tải kịch bản thẩm vấn...</p>;
  }

  if (loadError || !script) {
    return (
      <GlassCard className="space-y-3 border-rose-500/40 p-5">
        <p role="alert" className="text-sm text-rose-200">
          {loadError || 'Không có kịch bản cho vụ án này.'}
        </p>
        <Link href={`/case/${caseId}/scene`} className="text-xs font-bold text-amber-300 underline">
          Quay lại hiện trường
        </Link>
      </GlassCard>
    );
  }

  const selectedSuspect = suspects.find(({ id }) => id === selectedSuspectId);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-black uppercase text-white">
          <MessageSquareWarning className="h-6 w-6 text-amber-400" />
          Thẩm vấn phân nhánh • {caseId}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">{script.intro}</p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-3">
          <GlassCard className="space-y-2 p-4">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Chọn nghi phạm
            </h2>
            {suspects.map((suspect) => (
              <button
                key={suspect.id}
                type="button"
                onClick={() => setSelectedSuspectId(suspect.id)}
                className={`w-full rounded-lg border p-3 text-left transition ${
                  suspect.id === selectedSuspectId
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-slate-700 bg-slate-950/60 hover:border-slate-500'
                }`}
              >
                <span className="flex items-center gap-2 font-bold text-white">
                  <User className="h-4 w-4 text-amber-300" />
                  {suspect.name}
                </span>
                <span className="mt-1 block text-xs text-slate-400">
                  {suspect.role || 'Nghi phạm'}
                </span>
              </button>
            ))}
          </GlassCard>

          <GlassCard className="space-y-2 p-4">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Chứng cứ đã thu thập
            </h2>
            {clues.filter(({ id }) => foundClueIds.includes(id)).length ? (
              clues
                .filter(({ id }) => foundClueIds.includes(id))
                .map((clue) => (
                  <div key={clue.id} className="text-xs text-amber-200">
                    {clue.name}
                  </div>
                ))
            ) : (
              <p className="text-xs text-slate-400">
                Chưa có chứng cứ. Hãy quay lại hiện trường để thu thập.
              </p>
            )}
          </GlassCard>
        </aside>

        <section className="space-y-4">
          {selectedSuspect && (
            <GlassCard className="border-amber-500/30 p-4">
              <h2 className="font-black text-white">{selectedSuspect.name}</h2>
              <p className="mt-1 text-xs text-slate-400">
                {selectedSuspect.motive || 'Động cơ chưa được ghi trong hồ sơ.'}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-200">
                {suspectScripts?.intro}
              </p>
            </GlassCard>
          )}

          {askedForSuspect.map((answer) => {
            const question = suspectScripts?.questions.find(
              ({ id }) => id === answer.questionId
            );
            return (
              <GlassCard key={answer.questionId} className="space-y-2 border-emerald-500/30 p-4">
                <p className="text-xs font-bold text-amber-200">{question?.prompt}</p>
                <p className="text-sm leading-relaxed text-slate-200">
                  “{answer.response}”
                </p>
              </GlassCard>
            );
          })}

          {availableQuestions.length ? (
            <div className="space-y-2">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
                Hướng hỏi có thể mở
              </h2>
              {availableQuestions.map((question) => {
                const missingClues = question.required_clue_ids.filter(
                  (id) => !foundClueIds.includes(id)
                );
                return (
                  <button
                    key={question.id}
                    type="button"
                    disabled={missingClues.length > 0}
                    onClick={() => handleAsk(question)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-left transition hover:border-amber-400/60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="block text-sm font-bold text-white">
                      {question.prompt}
                    </span>
                    {missingClues.length > 0 && (
                      <span className="mt-2 block text-xs text-rose-300">
                        Cần thu thập: {missingClues.map((id) => clueNames.get(id) || id).join(', ')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <GlassCard className="p-4 text-sm text-slate-300">
              Đã khai thác hết các nhánh lời khai đang mở. Hãy tổng hợp chứng cứ
              và đưa ra kết luận.
            </GlassCard>
          )}

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/case/${caseId}/scene`}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
            >
              Thu thập thêm chứng cứ
            </Link>
            <Link
              href={`/case/${caseId}/verdict`}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
            >
              Đưa ra kết luận
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
