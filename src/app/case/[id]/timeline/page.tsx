'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { GlassCard } from '@/components/ui/GlassCard';
import { useAmbientAudio } from '@/components/audio/AmbientAudio';
import {
  loadProgress,
  saveProgress,
  claimRewardOnce,
} from '@/lib/progress';

interface TimelineEvent {
  id: string;
  time: string;
  title: string;
  correctOrder: number;
  supportingClueIds: string[];
}

interface TimelineClue {
  id: string;
  name: string;
}

const INITIAL_EVENTS: TimelineEvent[] = [
  { id: 'ev1', time: '22:45', title: 'Nạn nhân Lê Minh vào Kho số 4', correctOrder: 0, supportingClueIds: [] },
  { id: 'ev3', time: '23:15', title: 'Giằng co & án mạng xảy ra', correctOrder: 2, supportingClueIds: ['clue_watch'] },
  { id: 'ev2', time: '23:05', title: 'Nghi phạm Trần Hùng xuất hiện', correctOrder: 1, supportingClueIds: [] },
  { id: 'ev4', time: '23:25', title: 'Thủ phạm tẩu thoát, đánh rơi đồng hồ', correctOrder: 3, supportingClueIds: [] },
  { id: 'ev5', time: '23:45', title: 'Bảo vệ phát hiện hiện trường', correctOrder: 4, supportingClueIds: [] },
];

export default function TimelinePage() {
  const { playSoundEffect } = useAmbientAudio();
  const params = useParams<{ id: string }>();
  const caseId = params?.id || 'VA-001';

  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [checked, setChecked] = useState(false);
  const [alreadyRewarded, setAlreadyRewarded] = useState(false);
  const [clues, setClues] = useState<TimelineClue[]>([]);
  const [foundClueIds, setFoundClueIds] = useState<string[]>([]);
  const [selectedAnchorClueId, setSelectedAnchorClueId] = useState('');
  const [anchorClueIds, setAnchorClueIds] = useState<string[]>([]);

  useEffect(() => {
    async function initTimeline() {
      setLoading(true);
      const [{ data }, { data: clueData }, progress] = await Promise.all([
        supabase
          .from('timeline_events')
          .select('*')
          .eq('case_id', caseId),
        supabase.from('clues').select('id, name').eq('case_id', caseId),
        loadProgress(caseId),
      ]);

      let loaded: TimelineEvent[];
      if (data && data.length > 0) {
        loaded = data.map((row: any, idx: number) => ({
          id: row.id || `ev-${idx}`,
          time: row.time_label || row.time || '--:--',
          title: row.title || row.description || 'Sự kiện chưa rõ',
          correctOrder:
            typeof row.correct_order === 'number'
              ? row.correct_order
              : typeof row.order_index === 'number'
                ? row.order_index
                : idx,
          supportingClueIds: Array.isArray(row.supporting_clue_ids)
            ? row.supporting_clue_ids.filter(
                (id: unknown): id is string => typeof id === 'string'
              )
            : [],
        }));
      } else {
        loaded = [...INITIAL_EVENTS];
      }

      if (progress.timeline_done) {
        setAlreadyRewarded(true);
        const sorted = [...loaded].sort((a, b) => a.correctOrder - b.correctOrder);
        setEvents(sorted);
        setChecked(true);
      } else {
       // Xáo trộn ngẫu nhiên thật (Fisher-Yates), đảm bảo không trùng thứ tự đúng
const shuffleEvents = (list: TimelineEvent[]) => {
  const arr = [...list];
  if (arr.length <= 1) return arr;

  const correctIds = [...list]
    .sort((a, b) => a.correctOrder - b.correctOrder)
    .map((e) => e.id)
    .join(',');

  do {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  } while (arr.map((e) => e.id).join(',') === correctIds);

  return arr;
};

setEvents(shuffleEvents(loaded));

        setChecked(false);
      }

      const anchors = [...new Set(loaded.flatMap((event) => event.supportingClueIds))];
      const found = progress.found_clues || [];
      setClues((clueData || []) as TimelineClue[]);
      setFoundClueIds(found);
      setAnchorClueIds(anchors);
      setSelectedAnchorClueId(
        progress.timeline_done
          ? anchors.find((id) => found.includes(id)) || ''
          : ''
      );
      setLoading(false);
    }

    initTimeline();
  }, [caseId]);

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= events.length) return;
    const copy = [...events];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setEvents(copy);
    setChecked(false);
  };

  // Chuẩn hóa thứ tự theo rank tăng dần của correctOrder (phòng trường hợp DB đánh số từ 1 thay vì 0)
  const sortedIds = [...events]
    .sort((a, b) => a.correctOrder - b.correctOrder)
    .map((e) => e.id);

  const correctCount = events.filter((ev, idx) => ev.id === sortedIds[idx]).length;
  const accuracy =
    events.length > 0 ? Math.round((correctCount / events.length) * 100) : 0;
  const isSolved = events.length > 0 && correctCount === events.length;
  const anchorFound =
    anchorClueIds.length === 0 ||
    anchorClueIds.includes(selectedAnchorClueId);
  const canCompleteTimeline = isSolved && anchorFound;

  const handleVerify = async () => {
    setChecked(true);
    if (canCompleteTimeline && !checked) {
      playSoundEffect('reveal');
    }
    if (canCompleteTimeline && !alreadyRewarded) {
      await saveProgress(caseId, { timeline_done: true });
      await claimRewardOnce(`${caseId}:timeline:solved`);
      setAlreadyRewarded(true);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-400">
        Đang tải dữ liệu dòng thời gian cho vụ án {caseId}...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black uppercase tracking-wide text-white sm:text-2xl">
            <Clock className="h-6 w-6 text-amber-400" />
            <span>TÁI HIỆN VỤ ÁN - VỤ ÁN {caseId}</span>
          </h1>
          <p className="text-xs text-slate-400">
            DÒNG THỜI GIAN • Sắp xếp {events.length} sự kiện theo đúng trình tự xảy ra vụ án.
          </p>
        </div>

        <GlassCard className="px-4 py-2 text-xs font-bold">
          Độ chính xác:{' '}
          <span className={isSolved ? 'text-emerald-400' : 'text-amber-300'}>
            {accuracy}% ({correctCount}/{events.length} sự kiện khớp)
          </span>
        </GlassCard>
      </div>

      {/* Trục thời gian */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {events.map((ev, index) => {
          const isMatch = ev.id === sortedIds[index];
          return (
            <GlassCard
              key={ev.id}
              className={`flex flex-col justify-between p-4 transition ${
                checked
                  ? isMatch
                    ? 'border-emerald-500/70 bg-emerald-950/30'
                    : 'border-amber-500/70 bg-amber-950/25'
                  : 'border-slate-600/50'
              }`}
            >
              <div>
                <div className="inline-block rounded bg-slate-800 px-2.5 py-1 text-xs font-black text-amber-400">
                  {isSolved ? ev.time : '??:??'}
                </div>
                <p className="mt-3 text-sm font-semibold leading-snug text-slate-100">
                  {ev.title}
                </p>
              </div>

              <div className="mt-4 space-y-2">
                {checked && (
                  <div
                    className={`flex items-center gap-1 text-[11px] font-bold ${
                      isMatch ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {isMatch ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> ĐÃ XÁC THỰC
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5" /> SAI VỊ TRÍ
                      </>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveItem(index, -1)}
                    className="flex flex-1 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 py-1.5 text-slate-300 transition hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === events.length - 1}
                    onClick={() => moveItem(index, 1)}
                    className="flex flex-1 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 py-1.5 text-slate-300 transition hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Bố cục 3 cột bên dưới: CÁC MỐC THỜI GIAN | NEO MỐC | KẾT LUẬN RECONSTRUCTION */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Cột trái: CÁC MỐC THỜI GIAN */}
        <GlassCard className="space-y-3 p-4 lg:col-span-3">
          <div className="border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-amber-400">
            CÁC MỐC THỜI GIAN
          </div>
          <div className="space-y-2.5 border-l-2 border-slate-800 pl-3">
            {events.map((ev) => (
              <div key={ev.id} className="relative text-xs">
                <span className="absolute -left-[17px] top-1 h-2 w-2 rounded-full bg-amber-400" />
                <div className="font-bold text-amber-300">
                  {isSolved ? ev.time : '??:??'}
                </div>
                <div className="text-slate-300">{ev.title}</div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Cột giữa: CHỨNG CỨ NEO MỐC ÁN MẠNG */}
        <GlassCard className="space-y-3 border-cyan-500/30 p-4 lg:col-span-6">
          <div className="border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-cyan-300">
            ĐỐI CHIẾU SỰ THẬT & CHỨNG CỨ NEO MỐC
          </div>
          {anchorClueIds.length > 0 ? (
            <>
              <p className="text-xs text-slate-400">
                Chọn vật chứng có thời điểm khớp với mốc quan trọng trong dòng thời gian:
              </p>
              <div className="flex flex-wrap gap-2">
                {clues
                  .filter(({ id }) => foundClueIds.includes(id))
                  .map((clue) => (
                    <button
                      key={clue.id}
                      type="button"
                      onClick={() => setSelectedAnchorClueId(clue.id)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                        selectedAnchorClueId === clue.id
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-cyan-500/60'
                      }`}
                    >
                      {clue.name}
                    </button>
                  ))}
              </div>
              {!clues.some(({ id }) => foundClueIds.includes(id)) && (
                <p className="text-xs text-amber-200">
                  Cần thu thập vật chứng hỗ trợ trước khi neo mốc này.{' '}
                  <Link href={`/case/${caseId}/scene`} className="underline underline-offset-2">
                    Quay lại hiện trường
                  </Link>
                </p>
              )}
              {checked && isSolved && !anchorFound && (
                <p role="status" className="text-xs font-semibold text-amber-300">
                  Thứ tự sự kiện đúng, nhưng vật chứng được chọn chưa neo được mốc án mạng.
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">
              Hoán đổi các thẻ sự kiện ở dòng thời gian phía trên để tái hiện chính xác trình tự vụ án.
            </p>
          )}
        </GlassCard>

        {/* Cột phải: KẾT LUẬN RECONSTRUCTION */}
        <GlassCard className="flex flex-col justify-between gap-4 p-4 lg:col-span-3">
          <div className="space-y-3">
            <div className="border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-amber-400">
              KẾT LUẬN RECONSTRUCTION
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300">MỨC ĐỘ CHÍNH XÁC:</span>
                <span className={`font-black ${isSolved ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {accuracy}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-300"
                  style={{ width: `${accuracy}%` }}
                />
              </div>
            </div>

            <div className="text-xs text-slate-300">
              {checked && canCompleteTimeline && (
                <span className="font-bold text-emerald-400">
                  Chúc mừng! Bạn đã tái hiện chính xác toàn bộ vụ án {caseId}.
                </span>
              )}
              {checked && !canCompleteTimeline && !isSolved && (
                <span className="font-bold text-amber-400">
                  Vẫn còn điểm sai lệch thời gian. Hãy hoán đổi các thẻ bị đánh dấu!
                </span>
              )}
              {checked && !canCompleteTimeline && isSolved && (
                <span className="font-bold text-amber-400">
                  Hãy chọn vật chứng hỗ trợ mốc án mạng trước khi hoàn tất.
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleVerify}
            className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-3 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg transition hover:brightness-110"
          >
            TÁI HIỆN TOÀN BỘ VỤ ÁN
          </button>
        </GlassCard>
      </div>
    </div>
  );
}
