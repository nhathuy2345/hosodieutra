'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Map,
  Network,
  FileSearch,
  Microscope,
  Briefcase,
  BookOpen,
  Search,
  FolderKanban,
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

interface CaseLogSummary {
  scanned_clues: string[];
  board_links: { from: string; to: string }[];
  scene_clues?: string[];
  interrogated?: string[];
  solved?: boolean;
  progressPercent: number;
}

export default function HomePage() {
  const [cases, setCases] = useState<CaseItem[]>(FALLBACK_CASES);
  const [activeCaseId, setActiveCaseId] = useState<string>('VA-001');
  const [showNotebook, setShowNotebook] = useState(false);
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

      if (
        profile?.active_case_id &&
        loadedCases.some((c) => c.id === profile.active_case_id)
      ) {
        setActiveCaseId(profile.active_case_id);
      } else {
        setActiveCaseId(loadedCases[0].id);
      }
    }

    initHome();
  }, []);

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
        solved: percent >= 100,
        progressPercent: percent,
      });

      // 2. Tải % tiến độ của tất cả các vụ án cho tab Archive
      const map: Record<string, number> = {};
      await Promise.all(
        cases.map(async (c) => {
          const cp = await loadProgress(c.id);
          const count =
            Math.min(cp.scanned_clues?.length || 0, 3) +
            Math.min(cp.board_links?.length || 0, 3);
          map[c.id] = Math.min(100, Math.round((count / 6) * 100));
        })
      );
      setArchiveProgress(map);
    }

    loadNotebookData();
  }, [showNotebook, activeCaseId, cases]);

  const activeCase = cases.find((c) => c.id === activeCaseId) || cases[0];

  const handleSelectCase = async (id: string) => {
    setActiveCaseId(id);
    setShowNotebook(false);
    await updateProfile({ active_case_id: id });
  };

  const openNotebook = (tab: 'log' | 'archive') => {
    setNotebookTab(tab);
    setShowNotebook(true);
  };

  const quickMenus = [
    {
      label: 'BẢN ĐỒ THÀNH PHỐ',
      sub: 'CITY MAP',
      href: `/case/${activeCase.id}/map`,
      icon: Map,
    },
    {
      label: 'BẢNG MANH MỐI',
      sub: 'EVIDENCE BOARD',
      href: `/case/${activeCase.id}/board`,
      icon: Network,
    },
    {
      label: 'HỒ SƠ NGHI PHẠM',
      sub: 'SUSPECT FILES',
      href: `/case/${activeCase.id}/interrogate`,
      icon: FileSearch,
    },
    {
      label: 'PHÒNG PHÁP Y',
      sub: 'FORENSIC LAB',
      href: `/case/${activeCase.id}/lab`,
      icon: Microscope,
    },
    {
      label: 'TÁI HIỆN VỤ ÁN',
      sub: 'CRIME TIMELINE',
      href: `/case/${activeCase.id}/timeline`,
      icon: History,
    },
  ];

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#0b111a] text-slate-100 select-none">
      {/* Ảnh nền văn phòng thám tử */}
      <div
        className="absolute inset-0 scale-105 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/home-bg.jpg')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/40 to-slate-950/85" />

      <div className="relative z-10 flex min-h-screen flex-col justify-between p-4 md:p-6">
        <TopBar />

        <section className="mx-auto my-8 grid w-full max-w-6xl grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Cột Trái: Tiêu đề & Thẻ vụ án hiện tại */}
          <div className="space-y-6 lg:col-span-5">
            <div>
              <h1 className="text-4xl font-black tracking-tight text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] md:text-5xl">
                HỒ SƠ ĐIỀU TRA
              </h1>
              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300 md:text-sm">
                Vụ án bóng đêm • Criminal Investigation
              </p>
            </div>

            <GlassCard className="p-4">
              <div className="flex gap-4">
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-600 bg-slate-800">
                  <img
                    src={activeCase.cover_image_url || '/images/case-harbor.jpg'}
                    alt={activeCase.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Vụ án hiện tại • {activeCase.id}
                      </div>
                      <button
                        type="button"
                        onClick={() => openNotebook('archive')}
                        className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300 transition hover:bg-amber-500/25"
                      >
                        <FolderKanban className="h-3 w-3" />
                        <span>Đổi ({cases.length})</span>
                      </button>
                    </div>
                    <h2 className="mt-0.5 text-base font-bold uppercase leading-snug text-white">
                      {activeCase.title}
                    </h2>
                  </div>

                  <CaseProgressBar caseId={activeCase.id} />

                  <Link
                    href={`/case/${activeCase.id}/scene`}
                    className="mt-1 block w-full rounded-lg bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 py-1.5 text-center text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg transition hover:brightness-110"
                  >
                    Tiếp tục điều tra
                  </Link>
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Cột Phải: Nút Bắt đầu & Lưới 6 chức năng */}
          <div className="space-y-4 lg:col-span-7">
            <Link
              href={`/case/${activeCase.id}/scene`}
              className="group relative flex items-center justify-center gap-4 overflow-hidden rounded-2xl border-2 border-amber-300/80 bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-500 px-8 py-6 text-slate-950 shadow-[0_0_30px_rgba(245,158,11,0.35)] transition hover:scale-[1.01]"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-slate-900 bg-amber-200/60">
                <Search className="h-7 w-7 text-slate-900" />
              </div>
              <div className="text-left">
                <div className="text-2xl font-black tracking-wide md:text-3xl">
                  BẮT ĐẦU ĐIỀU TRA
                </div>
                <div className="text-xs font-bold uppercase tracking-widest text-slate-800">
                  {activeCase.subtitle || 'Chương 1: Khởi đầu điều tra'}
                </div>
              </div>
            </Link>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {quickMenus.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="group flex flex-col justify-between rounded-xl border border-slate-500/40 bg-slate-900/75 p-4 backdrop-blur-md transition hover:border-amber-400/70 hover:bg-slate-800/85"
                  >
                    <Icon className="h-8 w-8 text-amber-400/90 transition group-hover:scale-110" />
                    <div className="mt-4">
                      <div className="text-xs font-bold tracking-wide text-slate-100 md:text-sm">
                        {item.label}
                      </div>
                      <div className="text-[10px] font-medium tracking-wider text-slate-400">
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
                className="group flex flex-col justify-between rounded-xl border border-amber-500/40 bg-slate-900/75 p-4 text-left backdrop-blur-md transition hover:border-amber-400 hover:bg-slate-800/85"
              >
                <BookOpen className="h-8 w-8 text-amber-400 transition group-hover:scale-110" />
                <div className="mt-4">
                  <div className="text-xs font-bold tracking-wide text-slate-100 md:text-sm">
                    SỔ TAY ĐIỀU TRA
                  </div>
                  <div className="text-[10px] font-medium tracking-wider text-amber-300/80">
                    CASE LOG & ARCHIVE
                  </div>
                </div>
              </button>
            </div>
          </div>
        </section>

        <BottomBar />
      </div>

      {/* Modal Sổ tay điều tra (2 tab: Tổng hợp manh mối + Hồ sơ các vụ án) */}
      {showNotebook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-2xl border border-slate-700 bg-[#0f172a] p-6 shadow-2xl">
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
                  const statusLabel =
                    pct >= 100
                      ? 'Đã phá án'
                      : pct > 0
                        ? 'Đang điều tra'
                        : 'Chưa chơi';
                  const statusClass =
                    pct >= 100
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : pct > 0
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-slate-700/60 text-slate-300';

                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectCase(c.id)}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                        isCurrent
                          ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/50'
                          : 'border-slate-700/80 bg-slate-900/70 hover:border-slate-500 hover:bg-slate-800/80'
                      }`}
                    >
                      <img
                        src={c.cover_image_url || '/images/case-harbor.jpg'}
                        alt={c.title}
                        className="h-20 w-24 shrink-0 rounded-lg object-cover"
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
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
