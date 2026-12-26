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
  const [activeTab, setActiveTab] = useState<'statement' | 'clues' | 'motive'>('statement');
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

  const totalQuestionsForSuspect = suspectScripts?.questions.length || 0;
  const suspicionPercent =
    totalQuestionsForSuspect > 0
      ? Math.min(
          100,
          Math.round((askedForSuspect.length / totalQuestionsForSuspect) * 100)
        )
      : 0;
  const collectedClues = clues.filter(({ id }) => foundClueIds.includes(id));

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black uppercase tracking-wide text-white sm:text-2xl">
            <MessageSquareWarning className="h-6 w-6 text-amber-400" />
            <span>HỒ SƠ NGHI PHẠM - VỤ ÁN {caseId}</span>
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {script.intro}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Cột trái: Danh sách nghi phạm (cuộn ngang trên mobile, dọc trên desktop) */}
        <aside className="flex gap-2.5 overflow-x-auto pb-1 lg:col-span-3 lg:block lg:space-y-2.5 lg:overflow-visible lg:pb-0">
          {suspects.map((suspect) => {
            const isSelected = suspect.id === selectedSuspectId;
            return (
              <button
                key={suspect.id}
                type="button"
                onClick={() => setSelectedSuspectId(suspect.id)}
                className={`flex min-w-[200px] shrink-0 items-center gap-3 rounded-xl border p-3 text-left transition lg:w-full lg:min-w-0 ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_16px_rgba(245,158,11,0.2)]'
                    : 'border-slate-800 bg-slate-950/75 hover:border-slate-600'
                }`}
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
                  {suspect.avatar_url ? (
                    <img
                      src={suspect.avatar_url}
                      alt={suspect.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-amber-300">
                      <User className="h-6 w-6" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-black uppercase text-white">
                    {suspect.name}
                  </div>
                  <div className="truncate text-xs text-slate-400">
                    {suspect.role || 'Nghi phạm'}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Cột giữa: HỒ SƠ ĐIỀU TRA */}
        <section className="space-y-4 lg:col-span-6">
          {selectedSuspect && (
            <GlassCard className="space-y-4 border-slate-700/80 p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="h-32 w-28 shrink-0 overflow-hidden rounded-xl border-2 border-slate-600 bg-slate-900 shadow-lg">
                  {selectedSuspect.avatar_url ? (
                    <img
                      src={selectedSuspect.avatar_url}
                      alt={selectedSuspect.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-500">
                      <User className="h-10 w-10" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <span className="inline-block rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                    HỒ SƠ ĐIỀU TRA
                  </span>
                  <h2 className="text-xl font-black text-white">
                    {selectedSuspect.name}
                  </h2>
                  <div className="grid grid-cols-[90px_1fr] gap-y-1 text-xs">
                    <span className="text-slate-400">Nghề nghiệp:</span>
                    <span className="font-semibold text-slate-200">
                      {selectedSuspect.role || 'Chưa rõ'}
                    </span>
                    <span className="text-slate-400">Tình trạng:</span>
                    <span className="font-bold text-amber-400">
                      {availableQuestions.length > 0
                        ? 'ĐANG BỊ GIỮ ĐỂ LẤY LỜI KHAI'
                        : 'ĐÃ KHAI THÁC XONG'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-slate-950/80 p-1 text-[11px] sm:text-xs">
                {(
                  [
                    { key: 'statement', label: 'LỜI KHAI' },
                    { key: 'clues', label: 'CHỨNG CỨ LIÊN QUAN' },
                    { key: 'motive', label: 'ĐỘNG CƠ & ALIBI' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`rounded-md px-2 py-2 font-bold transition ${
                      activeTab === tab.key
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Nội dung Tab */}
              {activeTab === 'statement' && (
                <div className="space-y-3">
                  {askedForSuspect.map((answer) => {
                    const question = suspectScripts?.questions.find(
                      ({ id }) => id === answer.questionId
                    );
                    return (
                      <div
                        key={answer.questionId}
                        className="space-y-1.5 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5"
                      >
                        <p className="text-xs font-bold text-amber-200">
                          • {question?.prompt}
                        </p>
                        <p className="text-sm leading-relaxed text-slate-200">
                          “{answer.response}”
                        </p>
                      </div>
                    );
                  })}

                  {availableQuestions.length ? (
                    <div className="space-y-2 pt-1">
                      <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                        Hướng hỏi có thể mở
                      </div>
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
                            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3.5 text-left transition hover:border-amber-400/60 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <span className="block text-sm font-bold text-white">
                              {question.prompt}
                            </span>
                            {missingClues.length > 0 && (
                              <span className="mt-1.5 block text-xs text-rose-300">
                                Cần thu thập:{' '}
                                {missingClues
                                  .map((id) => clueNames.get(id) || id)
                                  .join(', ')}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs text-slate-300">
                      Đã khai thác hết các nhánh lời khai đang mở cho nghi phạm này.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'clues' && (
                <div className="space-y-2">
                  {collectedClues.length > 0 ? (
                    collectedClues.map((clue) => (
                      <div
                        key={clue.id}
                        className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-semibold text-amber-200"
                      >
                        • {clue.name}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400">
                      Chưa có chứng cứ nào được thu thập.
                    </p>
                  )}
                </div>
              )}

              {activeTab === 'motive' && (
                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs leading-relaxed text-slate-300">
                  <p>
                    <strong className="text-amber-300">Động cơ:</strong>{' '}
                    {selectedSuspect.motive ||
                      'Động cơ chưa được ghi trong hồ sơ.'}
                  </p>
                  {suspectScripts?.intro && (
                    <p>
                      <strong className="text-amber-300">Ghi chú:</strong>{' '}
                      {suspectScripts.intro}
                    </p>
                  )}
                </div>
              )}

              {/* Thanh mức độ khả nghi */}
              <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3">
                <div className="mb-1.5 flex items-center justify-between text-xs font-black uppercase">
                  <span className="text-rose-300">MỨC ĐỘ KHẢ NGHI:</span>
                  <span className="text-rose-400">{suspicionPercent}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-300"
                    style={{ width: `${suspicionPercent}%` }}
                  />
                </div>
              </div>
            </GlassCard>
          )}
        </section>

        {/* Cột phải: CÁC CHỨNG CỨ LIÊN QUAN & Tác vụ */}
        <aside className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/80 p-4 lg:col-span-3">
          <div className="space-y-3">
            <div className="border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-amber-400">
              CÁC CHỨNG CỨ LIÊN QUAN
            </div>
            {collectedClues.length ? (
              <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
                {collectedClues.map((clue) => (
                  <div
                    key={clue.id}
                    className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-amber-200"
                  >
                    {clue.name}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Chưa có chứng cứ. Hãy quay lại hiện trường để thu thập.
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => setActiveTab('statement')}
              className="flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 transition hover:brightness-110"
            >
              THẨM VẤN NGHI PHẠM
            </button>
            <Link
              href={`/case/${caseId}/board`}
              className="flex w-full items-center justify-center rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300"
            >
              ĐỐI CHIẾU CHỨNG CỨ
            </Link>
            <Link
              href={`/case/${caseId}/verdict`}
              className="flex w-full items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-950/30 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-300 transition hover:bg-emerald-900/40"
            >
              ĐƯA RA KẾT LUẬN
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
