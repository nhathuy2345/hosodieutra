'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAmbientAudio } from '@/components/audio/AmbientAudio';
import {
  Map,
  Network,
  FileSearch,
  Microscope,
  Briefcase,
  BookOpen,
  Search,
  FolderKanban,
  Paperclip,
  Star,
  X,
  CheckCircle2,
  Clock,
  FileText,
  ArrowRight,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { CaseItem } from '@/lib/types';
import { loadProfile, loadProgress, updateProfile } from '@/lib/progress';
import { TopBar } from '@/components/layout/TopBar';
import { BottomBar } from '@/components/layout/BottomBar';
import { GlassCard } from '@/components/ui/GlassCard';
import { CaseProgressBar } from '@/components/ui/CaseProgressBar';
import { History } from 'lucide-react';
import CaseArchiveBook from '@/components/CaseArchiveBook';
import { loadCaseArchiveData } from '@/lib/case-archive';
import type { CaseArchiveData } from '@/lib/case-archive';
import {
  loadNextInvestigationStep,
  InvestigationStep,
} from '@/lib/case-flow';
import { PlayerProgress } from '@/lib/progress';
const FALLBACK_CASES: CaseItem[] = [
  {
    id: 'VA-001',
    title: 'Án mạng ở Bến Cảng',
    subtitle: 'Chương 3: Manh mối bị giấu',
    difficulty: 3,
    chapters: 3,
    status: 'PUBLISHED',
    cover_image_url: '/images/case-harbor.jpg',
    play_count: 0,
  },
];

const FALLBACK_CASE_SUMMARIES: Record<string, string> = {
  'VA-001':
    'Thi thể Lê Minh, quản lý Kho số 4 ở Bến Cảng, được phát hiện sau một cuộc giằng co. Chiếc đồng hồ vỡ dừng ở 23:15, dấu giày bùn xuất hiện gần hiện trường, còn kho trưởng Trần Hùng khẳng định mình không có mặt. Hãy kiểm tra xem lời khai có đứng vững trước các vật chứng hay không.',
  'VA-003':
    'Hồ sơ VA-003 xoay quanh vụ việc của một bé gái 8 tuổi tại chung cư Saigon Pearl. Chương đầu mở ra hiện trường và những câu hỏi chưa có lời giải. Hãy lần theo dấu vết, đối chiếu các lời khai và dựng lại trình tự sự kiện trước khi đưa ra kết luận.',
};

interface CaseLogSummary {
  scanned_clues: string[];
  board_links: { from: string; to: string }[];
  scene_clues?: string[];
  interrogated?: string[];
  solved?: boolean;
  progressPercent: number;
}

export default function HomePage() {
  const { startMusic } = useAmbientAudio();
  const [cases, setCases] = useState<CaseItem[]>(FALLBACK_CASES);
  const [activeCaseId, setActiveCaseId] = useState<string>('VA-001');
  const [showNotebook, setShowNotebook] = useState(false);
  const [showBriefing, setShowBriefing] = useState(false);
  const [notebookTab, setNotebookTab] = useState<'log' | 'archive'>('log');
  const [caseLog, setCaseLog] = useState<CaseLogSummary>({
    scanned_clues: [],
    board_links: [],
    scene_clues: [],
    interrogated: [],
    solved: false,
    progressPercent: 0,
  });
  const [archiveProgress, setArchiveProgress] = useState<Record<string, number>>({});
  const [archiveSolved, setArchiveSolved] = useState<Record<string, boolean>>({});
  const [archiveData, setArchiveData] = useState<CaseArchiveData | null>(null);
  const [archiveCompletedAt, setArchiveCompletedAt] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveLoadingCaseId, setArchiveLoadingCaseId] = useState<string | null>(null);
  const [archiveError, setArchiveError] = useState('');
  const [nextStep, setNextStep] = useState<InvestigationStep | null>(null);
  const [nextStepError, setNextStepError] = useState('');
  const [caseThumbnails, setCaseThumbnails] = useState<{
    scene?: string;
    suspect?: string;
    clue?: string;
  }>({});

  useEffect(() => {
    async function initHome() {
      const [{ data }, profile] = await Promise.all([
        supabase
          .from('cases')
          .select('*')
          .eq('status', 'PUBLISHED')
          .order('id', { ascending: true }),
        loadProfile(),
      ]);

      const loadedCases: CaseItem[] =
        data && data.length > 0 ? data : FALLBACK_CASES;
      setCases(loadedCases);

      const selectedCaseId =
        profile?.active_case_id &&
        loadedCases.some((c) => c.id === profile.active_case_id)
          ? profile.active_case_id
          : loadedCases[0].id;
      setActiveCaseId(selectedCaseId);
      setShowBriefing(
        localStorage.getItem(`briefing_seen_${selectedCaseId}`) !== 'true'
      );
    }

    initHome();
  }, []);

  useEffect(() => {
    let active = true;
    setNextStep(null);
    setNextStepError('');
    const refreshNextStep = (progress?: PlayerProgress) => {
      void loadNextInvestigationStep(activeCaseId, progress)
        .then((step) => {
          if (!active) return;
          setNextStep(step);
          setNextStepError('');
        })
        .catch((error: unknown) => {
          if (!active) return;
          setNextStepError(
            error instanceof Error
              ? error.message
              : 'Không thể xác định bước điều tra tiếp theo.'
          );
        });
    };
    const handleProgressUpdate = (event: Event) => {
      const progress = (event as CustomEvent<PlayerProgress>).detail;
      if (progress?.case_id === activeCaseId) refreshNextStep(progress);
    };

    refreshNextStep();
    window.addEventListener('case-progress-updated', handleProgressUpdate);

    Promise.all([
      supabase
        .from('locations')
        .select('scene_bg_url')
        .eq('case_id', activeCaseId)
        .not('scene_bg_url', 'is', null)
        .limit(1)
        .maybeSingle(),
      supabase
        .from('suspects')
        .select('avatar_url')
        .eq('case_id', activeCaseId)
        .not('avatar_url', 'is', null)
        .limit(1)
        .maybeSingle(),
      supabase
        .from('clues')
        .select('image_url')
        .eq('case_id', activeCaseId)
        .not('image_url', 'is', null)
        .limit(1)
        .maybeSingle(),
    ]).then(([locRes, suspRes, clueRes]) => {
      if (!active) return;
      setCaseThumbnails({
        scene: locRes.data?.scene_bg_url || undefined,
        suspect: suspRes.data?.avatar_url || undefined,
        clue: clueRes.data?.image_url || undefined,
      });
    });

    return () => {
      active = false;
      window.removeEventListener('case-progress-updated', handleProgressUpdate);
    };
  }, [activeCaseId]);

  // Tải Case Log khi mở Sổ tay hoặc đổi vụ án
  useEffect(() => {
    if (!showNotebook) return;

    async function loadNotebookData() {
      // 1. Tải log của vụ án đang chọn
      const p = await loadProgress(activeCaseId);
      const scanned = p.scanned_clues || [];
      const links = p.board_links || [];
      const rawScene = localStorage.getItem(`scene_${activeCaseId}`);
      const sceneClues: string[] = rawScene ? JSON.parse(rawScene) : [];
      const rawInterrogate = localStorage.getItem(`interrogate_${activeCaseId}`);
      const interrogated: string[] = rawInterrogate ? JSON.parse(rawInterrogate) : [];

      const totalDone =
        Math.min(scanned.length, 3) +
        Math.min(links.length, 3) +
        (sceneClues.length > 0 ? 1 : 0);
      const percent = Math.min(100, Math.round((totalDone / 7) * 100));

      setCaseLog({
        scanned_clues: scanned,
        board_links: links,
        scene_clues: sceneClues,
        interrogated,
        solved: p.is_solved,
        progressPercent: percent,
      });

      // 2. Tải % tiến độ của tất cả các vụ án cho tab Archive
      const map: Record<string, number> = {};
      const solvedMap: Record<string, boolean> = {};
      await Promise.all(
        cases.map(async (c) => {
          const cp = await loadProgress(c.id);
          const count =
            Math.min(cp.scanned_clues?.length || 0, 3) +
            Math.min(cp.board_links?.length || 0, 3);
          map[c.id] = Math.min(100, Math.round((count / 6) * 100));
          solvedMap[c.id] = cp.is_solved;
        })
      );
      setArchiveProgress(map);
      setArchiveSolved(solvedMap);
    }

    loadNotebookData();
  }, [showNotebook, activeCaseId, cases]);

  const activeCase = cases.find((c) => c.id === activeCaseId) || cases[0];
  const caseSummary =
    activeCase.briefing_summary?.trim() ||
    activeCase.summary?.trim() ||
    activeCase.description?.trim() ||
    FALLBACK_CASE_SUMMARIES[activeCase.id] ||
    `Hồ sơ "${activeCase.title}" đang mở. ${activeCase.subtitle ? `${activeCase.subtitle}. ` : ''}Thu thập chứng cứ, kiểm tra các mối liên hệ và chỉ đưa ra kết luận khi dữ kiện đủ sức xác nhận.`;
  const caseGuide = activeCase.briefing_guide?.trim();

  const handleSelectCase = async (id: string) => {
    setActiveCaseId(id);
    setShowNotebook(false);
    if (localStorage.getItem(`briefing_seen_${id}`) !== 'true') {
      setShowBriefing(true);
    }
    await updateProfile({ active_case_id: id });
  };

  const closeBriefing = () => {
    localStorage.setItem(`briefing_seen_${activeCase.id}`, 'true');
    setShowBriefing(false);
  };

  const openNotebook = (tab: 'log' | 'archive') => {
    setNotebookTab(tab);
    setShowNotebook(true);
  };

  const openCaseArchive = async (caseId: string) => {
    setArchiveLoadingCaseId(caseId);
    setArchiveError('');
    try {
      const [data, progress] = await Promise.all([
        loadCaseArchiveData(caseId),
        loadProgress(caseId),
      ]);
      setArchiveData(data);
      setArchiveCompletedAt(progress.updated_at ?? null);
      setArchiveOpen(true);
    } catch (error) {
      setArchiveError(
        error instanceof Error ? error.message : 'Không thể mở sách lưu trữ.',
      );
    } finally {
      setArchiveLoadingCaseId(null);
    }
  };

  const defaultCaseCover = activeCase.cover_image_url || '/images/case-harbor.jpg';

  const quickMenus = [
    {
      label: 'BẢN ĐỒ THÀNH PHỐ',
      sub: 'CITY MAP',
      href: `/case/${activeCase.id}/map`,
      icon: Map,
      bgImg: '/images/city-map.jpg',
    },
    {
      label: 'BẢNG MANH MỐI',
      sub: 'EVIDENCE BOARD',
      href: `/case/${activeCase.id}/board`,
      icon: Network,
      stepKey: 'board' as const,
      bgImg: caseThumbnails.scene || defaultCaseCover,
    },
    {
      label: 'HỒ SƠ NGHI PHẠM',
      sub: 'SUSPECT FILES',
      href: `/case/${activeCase.id}/interrogate`,
      icon: FileSearch,
      stepKey: 'interrogate' as const,
      bgImg: caseThumbnails.suspect || defaultCaseCover,
    },
    {
      label: 'PHÒNG PHÁP Y',
      sub: 'FORENSIC LAB',
      href: `/case/${activeCase.id}/lab`,
      icon: Microscope,
      stepKey: 'lab' as const,
      bgImg: caseThumbnails.clue || defaultCaseCover,
    },
    {
      label: 'TÁI HIỆN VỤ ÁN',
      sub: 'CRIME TIMELINE',
      href: `/case/${activeCase.id}/timeline`,
      icon: History,
      stepKey: 'timeline' as const,
      bgImg: defaultCaseCover,
    },
  ];

  return (
      <main className="investigation-home relative min-h-screen w-full overflow-x-clip bg-[#080b0f] text-slate-100 selection:bg-amber-400/30">
      {/* Ảnh nền văn phòng thám tử */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/home-bg.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#080b0f]/60 via-[#080b0f]/52 to-[#080b0f]/82"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,_rgba(245,158,11,0.12),_transparent_55%)]"
      />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1600px] flex-col gap-5 p-3 sm:p-5 lg:gap-6 lg:p-7">
        <TopBar />

        <section className="mx-auto my-1 grid w-full max-w-[1200px] flex-1 grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:items-stretch lg:gap-7">
          {/* Cột Trái: Tiêu đề & Thẻ vụ án hiện tại */}
          <div className="space-y-5 lg:col-span-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.9)]" />
                Hồ sơ mật
              </div>
              <h1 className="text-4xl font-black tracking-tight text-[#f4ecda] drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] sm:text-5xl">
                Case<span className="text-amber-300">desk</span>
              </h1>
              <p className="max-w-xl text-xs leading-relaxed text-slate-300 sm:text-sm">
                Lần theo chứng cứ, đối chiếu lời khai và tìm ra sự thật phía sau mỗi vụ án.
              </p>
            </div>

            <GlassCard className="case-file-card relative p-0">
              <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-28 w-28 rounded-full bg-amber-300/5 blur-3xl" />
              <div className="flex gap-4 p-4 sm:gap-5 sm:p-5">
                <div className="relative w-28 shrink-0 self-center rotate-[-2deg] bg-[#e6dcc4] p-2 pb-3 shadow-[0_12px_24px_rgba(0,0,0,0.4)] sm:w-36">
                  <Paperclip className="absolute -top-3 left-3 z-10 h-7 w-7 -rotate-12 text-slate-300 drop-shadow-md" />
                  <img
                    src={activeCase.cover_image_url || '/images/case-harbor.jpg'}
                    alt={activeCase.title}
                    className="block h-auto w-full bg-slate-950"
                  />
                  <div className="mt-1 truncate text-[8px] font-black uppercase tracking-wide text-[#3d3528]">
                    {activeCase.id} • HỒ SƠ GỐC
                  </div>
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-200/80">
                        Hồ sơ đang mở • {activeCase.id}
                      </div>
                      <button
                        type="button"
                        onClick={() => openNotebook('archive')}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2 py-1 text-[10px] font-bold uppercase text-amber-200 transition hover:bg-amber-500/20"
                      >
                        <FolderKanban className="h-3 w-3" />
                        <span>Hồ sơ ({cases.length})</span>
                      </button>
                    </div>
                    <h2 className="mt-1 text-base font-black uppercase leading-snug text-white sm:text-lg">
                      {activeCase.title}
                    </h2>
                  </div>

                  <CaseProgressBar caseId={activeCase.id} />

                  <button
                    type="button"
                    onClick={() => setShowBriefing(true)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-600/80 bg-slate-950/60 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-200 transition hover:border-amber-400/70 hover:bg-amber-400/5 hover:text-amber-200"
                  >
                    <Briefcase className="h-3.5 w-3.5" />
                    Đọc hồ sơ & cách phá án
                  </button>

                </div>
              </div>
            </GlassCard>
          </div>

          {/* Cột Phải: Nút Bắt đầu & Lưới 6 chức năng */}
          <div className="space-y-5 lg:col-span-7">
            <Link
              href={nextStep?.href || `/case/${activeCase.id}/scene`}
              className="group relative flex min-h-36 items-center gap-4 overflow-hidden rounded-2xl border border-amber-300/40 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-slate-950/95 p-4 shadow-xl shadow-black/30 transition hover:border-amber-300/70 hover:shadow-amber-950/30 sm:gap-5 sm:p-5"
            >
              <span className="absolute inset-y-4 left-0 w-1 rounded-r-full bg-gradient-to-b from-amber-300 to-amber-600" />
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] sm:block">
                <img
                  src={activeCase.cover_image_url || '/images/case-harbor.jpg'}
                  alt=""
                  className="h-full w-full object-contain opacity-35 transition duration-500 group-hover:opacity-50"
                />
                <span className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/40 to-transparent" />
              </div>
              <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-300/30 bg-amber-400/10 text-amber-200 transition group-hover:bg-amber-400/20 sm:h-14 sm:w-14">
                <Search className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div className="relative z-10 min-w-0 flex-1 text-left">
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/80">
                  {nextStep ? 'BƯỚC ĐỀ XUẤT' : 'Hồ sơ đang mở'}
                </div>
                <div className="mt-1 text-lg font-black uppercase tracking-wide text-white sm:text-2xl">
                  {nextStep?.label || 'Vào hiện trường'}
                </div>
                <div className="mt-1 truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:text-xs">
                  {nextStep?.description || activeCase.subtitle || 'Chương 1: Khởi đầu điều tra'}
                </div>
                <span className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-300/50 bg-amber-300 px-3 py-2 text-[9px] font-black uppercase tracking-wide text-[#19170f] shadow-lg shadow-amber-950/30 transition group-hover:bg-amber-200 sm:text-[10px]">
                  Bắt đầu ngay
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>

            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-sm font-black uppercase tracking-[0.14em] text-white">
                  Trạm điều tra
                </h2>
                <p className="mt-1 text-[11px] text-slate-400">
                  Chọn một công cụ để tiếp tục phá án
                </p>
              </div>
              <span className="hidden rounded-full border border-slate-700 bg-slate-900/70 px-2.5 py-1 text-[10px] font-bold text-slate-400 sm:inline-flex">
                {quickMenus.length + 1} LỐI TẮT
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {quickMenus.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`group relative flex min-h-32 flex-col justify-between overflow-hidden rounded-xl border bg-slate-950/75 p-3.5 shadow-lg shadow-black/20 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-amber-400/50 hover:bg-slate-900/90 sm:p-4 ${
                      item.stepKey && nextStep?.key === item.stepKey
                        ? 'border-amber-400/70 ring-1 ring-amber-400/30'
                        : 'border-slate-700/80'
                    }`}
                  >
                    <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[68%]">
                      <img
                        src={item.bgImg}
                        alt=""
                        className="h-full w-full object-cover opacity-30 transition duration-500 group-hover:scale-105 group-hover:opacity-45"
                      />
                      <span className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/75 to-transparent" />
                    </div>
                    <div className="relative z-10 flex w-full items-center justify-between">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/20 bg-amber-400/10 text-amber-200 transition group-hover:border-amber-400/40 group-hover:bg-amber-400/15">
                        <Icon className="h-5 w-5 transition group-hover:scale-110" />
                      </div>
                      {item.stepKey && nextStep?.key === item.stepKey && (
                        <span className="rounded-full bg-amber-400/15 px-2 py-1 text-[9px] font-black text-amber-200">
                          TIẾP THEO
                        </span>
                      )}
                    </div>
                    <div className="relative z-10 mt-5">
                      <div className="text-[11px] font-bold tracking-wide text-slate-100 sm:text-xs">
                        {item.label}
                      </div>
                      <div className="mt-1 text-[9px] font-medium tracking-[0.14em] text-slate-500">
                        {item.sub}
                      </div>
                    </div>
                  </Link>
                );
              })}

              {/* Ô thứ 6: Sổ tay điều tra (mở Modal Case Log & Archive) */}
              <button
                type="button"
                onClick={() => openNotebook('log')}
                className="group relative flex min-h-32 flex-col justify-between overflow-hidden rounded-xl border border-amber-500/30 bg-slate-950/75 p-3.5 text-left shadow-lg shadow-black/20 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-amber-400/60 hover:bg-slate-900/90 sm:p-4"
              >
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[68%]">
                  <img
                    src={defaultCaseCover}
                    alt=""
                    className="h-full w-full object-cover opacity-30 transition duration-500 group-hover:scale-105 group-hover:opacity-45"
                  />
                  <span className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/75 to-transparent" />
                </div>
                <div className="relative z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/20 bg-amber-400/10 text-amber-200">
                  <BookOpen className="h-5 w-5 transition group-hover:scale-110" />
                </div>
                <div className="relative z-10 mt-5">
                  <div className="text-[11px] font-bold tracking-wide text-slate-100 sm:text-xs">
                    SỔ TAY ĐIỀU TRA
                  </div>
                  <div className="mt-1 text-[9px] font-medium tracking-[0.14em] text-amber-200/70">
                    CASE LOG & ARCHIVE
                  </div>
                </div>
              </button>
            </div>
            {nextStepError && (
              <p role="status" className="text-xs text-amber-200/80">
                {nextStepError}
              </p>
            )}
          </div>
        </section>

        <BottomBar />
      </div>

      {showBriefing && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="case-briefing-title"
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-500/40 bg-[#141516] p-5 shadow-2xl md:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">
                  Hồ sơ nhập môn • {activeCase.id}
                </div>
                <h2
                  id="case-briefing-title"
                  className="mt-1 text-xl font-black uppercase text-white md:text-2xl"
                >
                  {activeCase.title}
                </h2>
                {activeCase.subtitle && (
                  <p className="mt-1 text-xs text-slate-400">{activeCase.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={closeBriefing}
                aria-label="Đóng hồ sơ nhập môn"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                <FileText className="h-4 w-4" />
                Tóm lược vụ án
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{caseSummary}</p>
            </div>

            {caseGuide && (
              <div className="mt-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
                <div className="text-xs font-black uppercase tracking-wider text-cyan-300">
                  Ghi chú từ hồ sơ
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-200">
                  {caseGuide}
                </p>
              </div>
            )}

            <div className="mt-5">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                Quy trình điều tra
              </h3>
              <ol className="mt-3 space-y-2">
                {[
                  {
                    icon: Search,
                    title: 'Khám nghiệm hiện trường',
                    detail: 'Rà soát từng địa điểm, bật UV khi cần và kiểm tra dấu vết trước khi thu thập.',
                  },
                  {
                    icon: Microscope,
                    title: 'Phân tích pháp y',
                    detail: 'Quét mẫu rồi chọn hồ sơ đối chiếu phù hợp với kết quả.',
                  },
                  {
                    icon: Network,
                    title: 'Xâu chuỗi chứng cứ',
                    detail: 'Nối hai dữ kiện có liên quan và chọn lời giải thích được chứng cứ ủng hộ.',
                  },
                  {
                    icon: FileSearch,
                    title: 'Thẩm vấn nghi phạm',
                    detail: 'Chọn vật chứng đã thu thập phù hợp với câu hỏi; dùng sai chứng cứ sẽ làm giảm độ tin cậy.',
                  },
                  {
                    icon: Clock,
                    title: 'Tái hiện vụ án',
                    detail: 'Suy luận thứ tự sự kiện từ lời khai và vật chứng. Mốc giờ chỉ mở khi xếp đúng.',
                  },
                ].map((step, index) => {
                  return (
                    <li
                      key={step.title}
                      className="flex gap-3 rounded-lg border border-slate-800 bg-slate-900/70 p-3"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-black text-amber-300">
                        {index + 1}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-white">
                          {String(index + 1).padStart(2, '0')} • {step.title}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                          {step.detail}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeBriefing}
                className="rounded-lg border border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-slate-800"
              >
                Để sau
              </button>
              <Link
                href={`/case/${activeCase.id}/scene`}
                onClick={() => {
                  startMusic();
                  closeBriefing();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-400"
              >
                Bắt đầu điều tra
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </div>
      )}

      {/* Modal Sổ tay điều tra (2 tab: Tổng hợp manh mối + Hồ sơ các vụ án) */}
      {showNotebook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-2xl border border-slate-700 bg-[#141516] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-black uppercase text-white">
                  <BookOpen className="h-5 w-5 text-amber-400" />
                  <span>Sổ tay điều tra</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Theo dõi manh mối đã mở khóa và chuyển đổi giữa các hồ sơ vụ án
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotebook(false)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Chuyển Tab */}
            <div className="mb-5 flex gap-2">
              <button
                type="button"
                onClick={() => setNotebookTab('log')}
                className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                  notebookTab === 'log'
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Tổng hợp manh mối ({activeCase.id})
              </button>
              <button
                type="button"
                onClick={() => setNotebookTab('archive')}
                className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                  notebookTab === 'archive'
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Hồ sơ các vụ án ({cases.length})
              </button>
            </div>

            {/* TAB 1: CASE LOG */}
            {notebookTab === 'log' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {/* Hiện trường */}
                  <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase text-amber-400">
                      <FileText className="h-4 w-4" />
                      <span>Hiện trường</span>
                    </div>
                    <div className="mt-2 text-2xl font-black text-white">
                      {caseLog.scene_clues?.length || 0}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Vật chứng đã thu thập tại hiện trường
                    </p>
                    <Link
                      href={`/case/${activeCase.id}/scene`}
                      className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:underline"
                    >
                      <span>Mở hiện trường</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  {/* Phòng pháp y */}
                  <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase text-cyan-400">
                      <Microscope className="h-4 w-4" />
                      <span>Phòng pháp y</span>
                    </div>
                    <div className="mt-2 text-2xl font-black text-white">
                      {caseLog.scanned_clues.length}/3
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {caseLog.scanned_clues.length > 0 ? (
                        caseLog.scanned_clues.map((item) => (
                          <span
                            key={item}
                            className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-cyan-300"
                          >
                            {item}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          Chưa phân tích mẫu nào
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/case/${activeCase.id}/lab`}
                      className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 hover:underline"
                    >
                      <span>Vào phòng pháp y</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  {/* Bảng manh mối */}
                  <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase text-rose-400">
                      <Network className="h-4 w-4" />
                      <span>Bảng manh mối</span>
                    </div>
                    <div className="mt-2 text-2xl font-black text-white">
                      {caseLog.board_links.length}/3
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Mối liên hệ đã nối bằng dây đỏ
                    </p>
                    <Link
                      href={`/case/${activeCase.id}/board`}
                      className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-rose-300 hover:underline"
                    >
                      <span>Xem bảng manh mối</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>

                {/* Danh sách tóm tắt nhanh */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Tóm tắt liên kết đã tìm ra
                    </span>
                    <span className="text-[11px] font-bold text-amber-400">
                      Tiến độ: {caseLog.progressPercent}%
                    </span>
                  </div>
                  {caseLog.board_links.length > 0 ? (
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {caseLog.board_links.map((l, idx) => (
                        <li
                          key={idx}
                          className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                          <span>
                            Đã nối <strong>{l.from}</strong> ↔{' '}
                            <strong>{l.to}</strong>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Chưa có mối liên hệ nào được xác nhận. Hãy mở Bảng manh mối để bắt đầu xâu chuỗi chứng cứ.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: CASE ARCHIVE */}
            {notebookTab === 'archive' && (
              <div className="grid max-h-[60vh] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
                {cases.map((c) => {
                  const isCurrent = c.id === activeCase.id;
                  const pct = archiveProgress[c.id] ?? 0;
                  const isSolved = archiveSolved[c.id] ?? false;
                  const statusLabel =
                    isSolved
                      ? 'Đã phá án'
                      : pct > 0
                        ? 'Đang điều tra'
                        : 'Chưa chơi';
                  const statusClass =
                    isSolved
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : pct > 0
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-slate-700/60 text-slate-300';

                  return (
                    <div
                      key={c.id}
                      className={`flex min-w-0 flex-col gap-2 rounded-xl border p-3 transition ${
                        isCurrent
                          ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/50'
                          : 'border-slate-700/80 bg-slate-900/70 hover:border-slate-500 hover:bg-slate-800/80'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectCase(c.id)}
                        className="flex w-full min-w-0 items-center gap-3 text-left"
                      >
                        <img
                          src={c.cover_image_url || '/images/case-harbor.jpg'}
                          alt={c.title}
                          className="h-auto w-16 shrink-0 self-center rounded-lg border border-slate-600/70 bg-slate-950"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold uppercase text-amber-400">
                              {c.id}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${statusClass}`}
                            >
                              {statusLabel}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-sm font-black text-white">
                            {c.title}
                          </div>
                          {c.subtitle && (
                            <div className="truncate text-[11px] text-slate-400">
                              {c.subtitle}
                            </div>
                          )}
                          <div className="mt-1.5 flex items-center justify-between">
                            <div className="flex items-center gap-0.5">
                              {Array.from({ length: c.difficulty || 3 }).map(
                                (_, i) => (
                                  <Star
                                    key={i}
                                    className="h-3 w-3 fill-amber-400 text-amber-400"
                                  />
                                )
                              )}
                            </div>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-300">
                              <Clock className="h-3 w-3 text-amber-400" />
                              {pct}%
                            </span>
                          </div>
                        </div>
                      </button>
                      {isSolved && (
                        <button
                          type="button"
                          onClick={() => openCaseArchive(c.id)}
                          disabled={archiveLoadingCaseId === c.id}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2 py-2 text-[10px] font-black uppercase tracking-wide text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-60"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          {archiveLoadingCaseId === c.id ? 'Đang mở...' : 'Mở sách lưu trữ'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {archiveError && (
        <p role="alert" className="fixed bottom-5 right-5 z-[80] max-w-sm rounded-lg border border-rose-500/40 bg-slate-950 p-3 text-xs text-rose-200 shadow-xl">
          {archiveError}
        </p>
      )}
      {archiveData && (
        <CaseArchiveBook
          caseData={archiveData}
          isOpen={archiveOpen}
          onClose={() => setArchiveOpen(false)}
          completedAt={archiveCompletedAt}
        />
      )}
    </main>
  );
}
