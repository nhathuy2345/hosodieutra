'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CircleHelp,
  MapPin,
  X,
} from 'lucide-react';
import type { ArchiveRecord, CaseArchiveData } from '@/lib/case-archive';

interface CaseArchiveBookProps {
  caseData: CaseArchiveData;
  isOpen: boolean;
  onClose: () => void;
  completedAt?: string | null;
}

const CHAPTERS = [
  { title: 'Bìa hồ sơ', shortTitle: 'Bìa' },
  { title: 'Toàn cảnh vụ án', shortTitle: 'Toàn cảnh' },
  { title: 'Hồ sơ nghi phạm', shortTitle: 'Nghi phạm' },
  { title: 'Dòng thời gian', shortTitle: 'Timeline' },
  { title: 'Vật chứng & liên kết', shortTitle: 'Vật chứng' },
  { title: 'Lời giải & tổng kết', shortTitle: 'Lời giải' },
];

function textValue(record: ArchiveRecord, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number') return String(value);
  }
  return '';
}

function imageValue(record: ArchiveRecord, ...keys: string[]): string {
  return textValue(record, ...keys);
}

function isCulprit(suspect: ArchiveRecord): boolean {
  const flag =
    suspect.is_culprit ??
    suspect.is_murderer ??
    suspect.is_guilty ??
    suspect.is_killer ??
    suspect.is_criminal;
  if (flag === true) return true;
  if (typeof flag === 'string' && /^(true|yes|1|hung thủ|thủ phạm)$/i.test(flag.trim())) {
    return true;
  }

  return /hung thủ|thủ phạm|killer|culprit/i.test(
    textValue(suspect, 'truth', 'conclusion', 'true_identity', 'final_verdict', 'role', 'status'),
  );
}

function isNamedCulprit(suspect: ArchiveRecord, caseData: CaseArchiveData): boolean {
  const culpritName = textValue(
    caseData,
    'culprit_name',
    'killer_name',
    'murderer_name',
    'guilty_suspect',
  ).toLocaleLowerCase();
  return Boolean(culpritName) &&
    textValue(suspect, 'name').toLocaleLowerCase() === culpritName;
}

function suspectConclusion(suspect: ArchiveRecord): string {
  return textValue(
    suspect,
    'archive_conclusion',
    'truth',
    'conclusion',
    'confession',
    'true_identity',
    'final_truth',
    'final_verdict',
    'verdict',
  );
}

function timeOrder(record: ArchiveRecord): number | null {
  for (const key of ['correct_order', 'order_index', 'sequence', 'position']) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }

  const time = textValue(record, 'time_label', 'time', 'event_time');
  const match = time.match(/(\d{1,2}):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function formatCompletionDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(date);
}

function CaseArchivePage({
  caseData,
  pageIndex,
  completedAt,
}: {
  caseData: CaseArchiveData;
  pageIndex: number;
  completedAt?: string | null;
}) {
  const locations = caseData.locations ?? [];
  const clues = caseData.clues ?? [];
  const suspects = caseData.suspects ?? [];
  const links = caseData.clue_links ?? [];
  const orderedEvents = useMemo(
    () =>
      (caseData.timeline_events ?? [])
        .map((event, index) => ({ event, index, order: timeOrder(event) }))
        .sort((a, b) => {
          if (a.order !== null && b.order !== null) return a.order - b.order;
          if (a.order !== null) return -1;
          if (b.order !== null) return 1;
          return a.index - b.index;
        })
        .map(({ event }) => event),
    [caseData.timeline_events],
  );
  const clueNames = new Map(
    clues.map((clue, index) => [
      textValue(clue, 'id'),
      textValue(clue, 'name', 'title') || `Manh mối ${index + 1}`,
    ]),
  );
  const summary = textValue(
    caseData,
    'briefing_summary',
    'summary',
    'description',
    'subtitle',
    'briefing_guide',
  );
  const solution = textValue(
    caseData,
    'archive_solution',
    'solution',
    'solution_text',
    'resolution',
    'conclusion',
    'ending',
    'briefing_guide',
    'description',
    'summary',
    'briefing_summary',
  );
  const victimName = textValue(caseData, 'archive_victim_name', 'victim_name', 'victim');
  const victimDescription = textValue(
    caseData,
    'archive_victim_description',
    'victim_description',
  );
  const centralMystery = textValue(caseData, 'archive_mystery', 'central_mystery', 'mystery');
  const title = textValue(caseData, 'title') || caseData.id;
  const pageStyle =
    'relative min-h-[min(54dvh,500px)] overflow-y-auto rounded-sm border border-[#8b7654]/40 bg-[#e8dcc0] p-5 pb-12 text-[#302719] shadow-[inset_0_0_35px_rgba(87,61,29,0.12)] sm:p-7 lg:min-h-[min(54dvh,520px)] lg:p-9';
  const Missing = ({ children }: { children: string }) => (
    <p className="rounded border border-dashed border-[#8b7654]/40 px-3 py-4 text-sm italic text-[#75674f]">
      {children}
    </p>
  );

  return (
    <article className={pageStyle}>
      {pageIndex === 0 && (
        <div className="flex min-h-[min(55dvh,530px)] flex-col items-center justify-center text-center">
          {imageValue(caseData, 'cover_image_url', 'cover_url') && (
            <img
              src={imageValue(caseData, 'cover_image_url', 'cover_url')}
              alt=""
              className="mb-5 h-32 w-28 rounded border-4 border-[#8b7654]/30 object-cover shadow-md"
            />
          )}
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#75674f]">
            Hồ sơ điều tra • {caseData.id}
          </p>
          <h2 className="mt-4 max-w-lg text-3xl font-black leading-tight sm:text-4xl">
            {title}
          </h2>
          <p className="mt-3 text-sm text-[#75674f]">
            {'★'.repeat(Math.max(0, Math.min(5, Math.round(Number(caseData.difficulty) || 0)))) || 'Chưa xếp hạng'}
          </p>
          <span className="mt-7 rotate-[-8deg] border-2 border-red-800/80 px-4 py-2 text-sm font-black tracking-[0.18em] text-red-800">
            ĐÃ KHÉP LẠI
          </span>
          {formatCompletionDate(completedAt) && (
            <p className="mt-6 flex items-center gap-2 text-xs text-[#75674f]">
              <CalendarClock className="h-4 w-4" />
              Hoàn thành {formatCompletionDate(completedAt)}
            </p>
          )}
        </div>
      )}

      {pageIndex === 1 && (
        <div>
          <PageHeading chapter="Chương 1" title="Toàn cảnh vụ án" />
          <p className="whitespace-pre-line text-sm leading-7">
            {summary || 'Hồ sơ chưa có nội dung tóm tắt.'}
          </p>
          {(victimName || victimDescription || centralMystery) && (
            <dl className="mt-6 space-y-4 border-t border-[#8b7654]/30 pt-4 text-sm">
              {(victimName || victimDescription) && (
                <div>
                  <dt className="font-bold uppercase tracking-wide text-[#75674f]">Nạn nhân</dt>
                  <dd className="mt-1 whitespace-pre-line">
                    {victimName && <strong>{victimName}</strong>}
                    {victimName && victimDescription ? ' — ' : ''}
                    {victimDescription}
                  </dd>
                </div>
              )}
              {centralMystery && (
                <div>
                  <dt className="font-bold uppercase tracking-wide text-[#75674f]">Bí ẩn trung tâm</dt>
                  <dd className="mt-1 whitespace-pre-line">
                    {centralMystery}
                  </dd>
                </div>
              )}
            </dl>
          )}
          {locations.length > 0 && (
            <div className="mt-6 border-t border-[#8b7654]/30 pt-4">
              <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#75674f]">
                <MapPin className="h-4 w-4" /> Địa điểm liên quan
              </h3>
              <ul className="space-y-2">
                {locations.map((location, index) => (
                  <li key={textValue(location, 'id') || index} className="text-sm">
                    <strong>{textValue(location, 'name') || `Địa điểm ${index + 1}`}</strong>
                    {textValue(location, 'description') && (
                      <p className="mt-0.5 whitespace-pre-line text-[#75674f]">
                        {textValue(location, 'description')}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {pageIndex === 2 && (
        <div>
          <PageHeading chapter="Chương 2" title="Hồ sơ nghi phạm" />
          {suspects.length === 0 ? (
            <Missing>Hồ sơ này không có dữ liệu nghi phạm.</Missing>
          ) : (
            <div className="space-y-4">
              {suspects.map((suspect, index) => {
                const culprit = isCulprit(suspect) || isNamedCulprit(suspect, caseData);
                const portrait = imageValue(suspect, 'avatar_url', 'image_url', 'photo_url', 'image');
                return (
                  <section
                    key={textValue(suspect, 'id') || index}
                    className={`rounded border p-3 ${culprit ? 'border-red-800/60 bg-red-900/5' : 'border-[#8b7654]/30'}`}
                  >
                    <div className="flex gap-3">
                      {portrait ? (
                        <img
                          src={portrait}
                          alt={textValue(suspect, 'name') || 'Ảnh nghi phạm'}
                          className="h-20 w-16 shrink-0 rounded border border-[#8b7654]/30 object-cover"
                        />
                      ) : (
                        <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded border border-[#8b7654]/30 bg-[#d8c9a8] text-[#75674f]">
                          <CircleHelp className="h-7 w-7" aria-label="Chưa có ảnh" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold">
                          {textValue(suspect, 'name') || `Nghi phạm ${index + 1}`}
                        </h3>
                        <p className="text-xs text-[#75674f]">
                          {textValue(suspect, 'role', 'occupation') || 'Chưa có thông tin vai trò'}
                        </p>
                        {culprit && (
                          <span className="mt-2 inline-block border border-red-800/60 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-red-800">
                            Hung thủ
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 space-y-2 text-sm">
                      {textValue(suspect, 'motive', 'motivation') && (
                        <p><strong>Động cơ:</strong> {textValue(suspect, 'motive', 'motivation')}</p>
                      )}
                      {textValue(suspect, 'alibi', 'statement', 'initial_statement') && (
                        <p className="whitespace-pre-line">
                          <strong>Lời khai ban đầu:</strong> {textValue(suspect, 'alibi', 'statement', 'initial_statement')}
                        </p>
                      )}
                      {suspectConclusion(suspect) && (
                        <p className="whitespace-pre-line">
                          <strong>Kết luận:</strong> {suspectConclusion(suspect)}
                        </p>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {pageIndex === 3 && (
        <div>
          <PageHeading chapter="Chương 3" title="Dòng thời gian" />
          {orderedEvents.length === 0 ? (
            <Missing>Hồ sơ này chưa có sự kiện trong dòng thời gian.</Missing>
          ) : (
            <ol className="relative ml-2 border-l border-[#8b7654]/50 pl-5">
              {orderedEvents.map((event, index) => (
                <li key={textValue(event, 'id') || index} className="relative pb-6 last:pb-0">
                  <span className="absolute -left-[1.63rem] top-1 h-3 w-3 rounded-full border-2 border-[#e8dcc0] bg-[#755b35]" />
                  <p className="text-xs font-bold tracking-wider text-[#755b35]">
                    {textValue(event, 'time_label', 'time', 'event_time') || `Sự kiện ${index + 1}`}
                  </p>
                  <h3 className="mt-1 font-bold">
                    {textValue(event, 'title', 'name') || 'Sự kiện chưa có tiêu đề'}
                  </h3>
                  {textValue(event, 'description', 'details') && (
                    <p className="mt-1 whitespace-pre-line text-sm text-[#75674f]">
                      {textValue(event, 'description', 'details')}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {pageIndex === 4 && (
        <div>
          <PageHeading chapter="Chương 4" title="Vật chứng & liên kết suy luận" />
          {clues.length === 0 ? (
            <Missing>Hồ sơ này chưa có vật chứng.</Missing>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {clues.map((clue, index) => {
                const image = imageValue(clue, 'image_url', 'photo_url', 'image', 'image_path');
                return (
                  <article key={textValue(clue, 'id') || index} className="overflow-hidden rounded border border-[#8b7654]/30">
                    {image && (
                      <img
                        src={image}
                        alt={textValue(clue, 'name') || ''}
                        className="h-32 w-full object-cover"
                      />
                    )}
                    <div className="p-3">
                      <h3 className="font-bold">#{index + 1} {textValue(clue, 'name', 'title') || `Manh mối ${index + 1}`}</h3>
                      {textValue(clue, 'description', 'details') && (
                        <p className="mt-1 whitespace-pre-line text-sm text-[#75674f]">
                          {textValue(clue, 'description', 'details')}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <div className="mt-6 border-t border-[#8b7654]/30 pt-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#75674f]">
              Liên kết suy luận
            </h3>
            {links.length === 0 ? (
              <Missing>Chưa có liên kết giữa các manh mối.</Missing>
            ) : (
              <ul className="space-y-2">
                {links.map((link, index) => {
                  const fromId = textValue(link, 'from_clue_id', 'source_clue_id');
                  const toId = textValue(link, 'to_clue_id', 'target_clue_id');
                  return (
                    <li key={textValue(link, 'id') || index} className="rounded border border-[#8b7654]/30 p-3 text-sm">
                      <span className="font-bold">{clueNames.get(fromId) || fromId || 'Vật chứng'}</span>
                      <span className="mx-2 text-[#8b7654]">↔</span>
                      <span className="font-bold">{clueNames.get(toId) || toId || 'Vật chứng'}</span>
                      {textValue(link, 'link_label', 'label', 'reason') && (
                        <p className="mt-1 text-[#75674f]">{textValue(link, 'link_label', 'label', 'reason')}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {pageIndex === 5 && (
        <div>
          <PageHeading chapter="Chương 5" title="Lời giải & tổng kết" />
          {solution ? (
            <>
              {textValue(caseData, 'archive_solution', 'solution', 'solution_text', 'resolution', 'conclusion', 'ending') ? (
                <p className="whitespace-pre-line text-sm leading-7">{solution}</p>
              ) : (
                <section className="rounded border border-[#8b7654]/35 bg-[#d8c9a8]/50 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#75674f]">
                    Tóm lược nội dung hiện có
                  </p>
                  <p className="mt-2 whitespace-pre-line text-sm leading-7">{solution}</p>
                  <p className="mt-4 border-t border-[#8b7654]/25 pt-3 text-xs italic text-[#75674f]">
                    Hồ sơ chưa có trường lời giải riêng; phần trên được lấy từ mô tả/tóm tắt đã lưu.
                  </p>
                </section>
              )}
            </>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center rounded border border-dashed border-[#8b7654]/40 bg-[#d8c9a8]/30 p-6 text-center">
              <CircleHelp className="h-8 w-8 text-[#8b7654]" />
              <p className="mt-3 font-bold">Chưa có lời giải trong hồ sơ này</p>
              <p className="mt-2 max-w-sm text-sm leading-6 text-[#75674f]">
                Nội dung tổng kết sẽ xuất hiện tại đây khi được bổ sung vào dữ liệu vụ án.
              </p>
            </div>
          )}
          {suspects.some((suspect) => isCulprit(suspect) || isNamedCulprit(suspect, caseData)) && (
            <div className="mt-6 border-t border-[#8b7654]/30 pt-4">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#75674f]">
                Kết luận về thủ phạm
              </h3>
              {suspects.filter((suspect) => isCulprit(suspect) || isNamedCulprit(suspect, caseData)).map((suspect, index) => (
                <p key={textValue(suspect, 'id') || index} className="whitespace-pre-line text-sm leading-7">
                  {suspectConclusion(suspect) ||
                    textValue(suspect, 'name') ||
                    'Kết luận đã xác nhận.'}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      <span className="absolute bottom-3 right-5 text-xs text-[#75674f]">
        {pageIndex + 1}
      </span>
    </article>
  );
}

function PageHeading({ chapter, title }: { chapter: string; title: string }) {
  return (
    <header className="mb-5 border-b border-[#8b7654]/40 pb-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#75674f]">{chapter}</p>
      <h2 className="mt-1 text-2xl font-black">{title}</h2>
    </header>
  );
}

export default function CaseArchiveBook({
  caseData,
  isOpen,
  onClose,
  completedAt,
}: CaseArchiveBookProps) {
  const [activePage, setActivePage] = useState(0);
  const scrollContainer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.target instanceof HTMLElement && (
        event.target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)
      )) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setActivePage((page) => Math.max(0, page - 1));
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setActivePage((page) => Math.min(CHAPTERS.length - 1, page + 1));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    scrollContainer.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activePage]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#030609]/90 p-2 backdrop-blur-md sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="case-archive-title"
        className="flex h-[96dvh] min-h-0 w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-amber-200/20 bg-[#11130f] shadow-2xl shadow-black/60 sm:h-[92dvh]"
      >
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BookOpen className="h-5 w-5 shrink-0 text-amber-300" />
            <div className="min-w-0">
              <h1 id="case-archive-title" className="truncate text-sm font-black uppercase tracking-wider text-amber-100 sm:text-base">
                Sách hồ sơ đóng lại
              </h1>
              <p className="truncate text-[10px] text-slate-400">{caseData.id} • {textValue(caseData, 'title')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-bold text-slate-300 transition hover:border-amber-300/40 hover:text-white"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Đóng / Quay lại</span>
          </button>
        </header>

        <nav aria-label="Mục lục sách lưu trữ" className="flex gap-2 overflow-x-auto border-b border-white/10 px-3 py-2 [scrollbar-width:thin] sm:px-5">
          {CHAPTERS.map((chapter, index) => (
            <button
              key={chapter.title}
              type="button"
              onClick={() => setActivePage(index)}
              aria-current={activePage === index ? 'location' : undefined}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-bold transition ${
                activePage === index
                  ? 'border-amber-300/50 bg-amber-300/15 text-amber-100'
                  : 'border-white/10 text-slate-400 hover:border-white/30 hover:text-slate-200'
              }`}
            >
              <span className="sm:hidden">{chapter.shortTitle}</span>
              <span className="hidden sm:inline">{chapter.title}</span>
            </button>
          ))}
        </nav>

        <div ref={scrollContainer} className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-4">
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-2 rounded-lg border border-[#8b7654]/30 bg-[#b7a37d] p-2 shadow-[0_20px_70px_rgba(0,0,0,0.45)] lg:grid-cols-2 lg:gap-0 lg:p-3">
            <CaseArchivePage caseData={caseData} pageIndex={activePage} completedAt={completedAt} />
            <div className="hidden border-l border-[#756044]/40 pl-3 lg:block">
              {activePage + 1 < CHAPTERS.length ? (
                <CaseArchivePage caseData={caseData} pageIndex={activePage + 1} completedAt={completedAt} />
              ) : (
                <div className="flex min-h-[min(54dvh,520px)] items-center justify-center rounded-sm border border-[#8b7654]/40 bg-[#e8dcc0] text-sm italic text-[#75674f]">
                  Hết hồ sơ
                </div>
              )}
            </div>
          </div>
        </div>

        <footer className="flex items-center justify-between border-t border-white/10 px-4 py-3 sm:px-6">
          <button
            type="button"
            disabled={activePage === 0}
            onClick={() => setActivePage((page) => Math.max(0, page - 1))}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-bold text-slate-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" /> Trang trước
          </button>
          <span className="text-[10px] font-bold tracking-wider text-slate-400">
            {activePage + 1} / {CHAPTERS.length}
          </span>
          <button
            type="button"
            disabled={activePage === CHAPTERS.length - 1}
            onClick={() => setActivePage((page) => Math.min(CHAPTERS.length - 1, page + 1))}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-bold text-slate-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Trang sau <ArrowRight className="h-4 w-4" />
          </button>
        </footer>
      </section>
    </div>
  );
}
