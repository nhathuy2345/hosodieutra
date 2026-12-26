'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Clock3,
  ChevronRight,
  FileSearch,
  FlaskConical,
  Gavel,
  Map,
  Network,
  Search,
} from 'lucide-react';
import { AudioToggle, useAmbientAudio } from '@/components/audio/AmbientAudio';
import { BackButton } from '@/components/ui/BackButton';
import CaseArchiveBook from '@/components/CaseArchiveBook';
import { loadCaseArchiveData } from '@/lib/case-archive';
import type { CaseArchiveData } from '@/lib/case-archive';
import { loadProgress, PlayerProgress, registerCasePlay } from '@/lib/progress';
import { supabase } from '@/lib/supabase';
import {
  InvestigationStep,
  loadNextInvestigationStep,
} from '@/lib/case-flow';

interface CaseNavigationProps {
  caseId: string;
}

export function CaseNavigation({ caseId }: CaseNavigationProps) {
  const { playSoundEffect } = useAmbientAudio();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTabRef = useRef<HTMLAnchorElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [isSolved, setIsSolved] = useState(false);
  const [nextStep, setNextStep] = useState<InvestigationStep | null>(null);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [archiveData, setArchiveData] = useState<CaseArchiveData | null>(null);
  const [archiveCompletedAt, setArchiveCompletedAt] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState('');
  const [isEasyCase, setIsEasyCase] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [databaseGuide, setDatabaseGuide] = useState('');
  const tabs = [
    { label: 'Bản đồ', href: `/case/${caseId}/map`, icon: Map },
    { label: 'Hiện trường', href: `/case/${caseId}/scene`, icon: Search, stepKey: 'scene' },
    { label: 'Pháp y', href: `/case/${caseId}/lab`, icon: FlaskConical, stepKey: 'lab' },
    { label: 'Bảng manh mối', href: `/case/${caseId}/board`, icon: Network, stepKey: 'board' },
    { label: 'Thẩm vấn', href: `/case/${caseId}/interrogate`, icon: FileSearch, stepKey: 'interrogate' },
    { label: 'Tái hiện', href: `/case/${caseId}/timeline`, icon: Clock3, stepKey: 'timeline' },
    { label: 'Kết luận', href: `/case/${caseId}/verdict`, icon: Gavel, stepKey: 'verdict' },
  ];

  const routeSection = pathname.split('/').filter(Boolean).pop() || 'scene';
  const section =
    routeSection === 'scene' && searchParams.get('view') === 'cctv'
      ? 'surveillance'
      : routeSection;
  const guideBySection: Record<string, { title: string; steps: string[] }> = {
    map: {
      title: 'Cách dùng bản đồ',
      steps: [
        'Chọn một địa điểm được đánh dấu trên bản đồ.',
        'Địa điểm khóa sẽ mở sau khi thu thập đủ manh mối cần thiết.',
        'Nhấn “Khám nghiệm” để chuyển đến hiện trường.',
      ],
    },
    scene: {
      title: 'Cách khám nghiệm hiện trường',
      steps: [
        'Dùng Đèn pin để soi từng vùng hiện trường.',
        'Nút UV chỉ bật khi cần tìm dấu vết ẩn.',
        'Di chuyển đèn đến dấu vết, đọc mô tả rồi nhấn “Thu thập vật chứng”.',
      ],
    },
    lab: {
      title: 'Cách dùng phòng pháp y',
      steps: [
        'Chọn một mẫu vật ở danh sách bên trái.',
        'Chọn phương án đối chiếu hoặc vật chứng đúng với mẫu.',
        'Nhấn nút xác nhận. Khi đủ mọi mẫu, hệ thống chuyển sang bảng manh mối.',
      ],
    },
    board: {
      title: 'Cách xâu chuỗi manh mối',
      steps: [
        'Chọn lần lượt hai thẻ có liên quan.',
        'Chọn câu giải thích đúng cho mối liên hệ.',
        'Chọn vật chứng trực tiếp hỗ trợ rồi xác nhận.',
      ],
    },
    surveillance: {
      title: 'Cách trích xuất camera',
      steps: [
        'Chọn camera đang hoạt động trong danh sách.',
        'Dùng thanh timeline hoặc nút tua để tìm đúng thời điểm.',
        'Trích xuất khung hình, kiểm tra vật chứng liên kết rồi nhấn “Thu thập vật chứng”.',
      ],
    },
    interrogate: {
      title: 'Cách thẩm vấn nghi phạm',
      steps: [
        'Chọn một câu hỏi trong danh sách.',
        'Chọn vật chứng đã thu thập phù hợp với câu hỏi.',
        'Chọn câu trả lời, lưu ý vật chứng sai có thể làm giảm độ tin cậy.',
      ],
    },
    timeline: {
      title: 'Cách tái hiện vụ án',
      steps: [
        'Sắp xếp các sự kiện theo thứ tự thời gian.',
        'Nhấn kiểm tra thứ tự sau khi hoàn tất.',
        'Nếu một mốc chưa mở, chọn vật chứng neo mốc phù hợp rồi thử lại.',
      ],
    },
    verdict: {
      title: 'Cách đưa ra kết luận',
      steps: [
        'Chọn nghi phạm mà vật chứng chỉ ra.',
        'Chọn các vật chứng dùng để giải thích kết luận.',
        'Nhấn xác nhận kết quả để xem hệ thống đánh giá.',
      ],
    },
  };
  const guide = guideBySection[section] || guideBySection.scene;

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  }, [pathname]);

  useEffect(() => {
    let active = true;
    setShowGuide(false);

    supabase
      .from('cases')
      .select('difficulty, briefing_guide')
      .eq('id', caseId)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const easy = data?.difficulty === 1;
        setIsEasyCase(easy);
        setDatabaseGuide(data?.briefing_guide?.trim() || '');
        if (easy) {
          const key = `guide_seen_${caseId}_${section}`;
          if (localStorage.getItem(key) !== 'true') setShowGuide(true);
        }
      });

    return () => {
      active = false;
    };
  }, [caseId, section]);

  const closeGuide = () => {
    localStorage.setItem(`guide_seen_${caseId}_${section}`, 'true');
    setShowGuide(false);
  };

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const updateScrollCue = () => {
      setCanScrollRight(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2);
    };
    updateScrollCue();
    nav.addEventListener('scroll', updateScrollCue, { passive: true });
    const observer = new ResizeObserver(updateScrollCue);
    observer.observe(nav);
    return () => {
      nav.removeEventListener('scroll', updateScrollCue);
      observer.disconnect();
    };
  }, [caseId]);

  useEffect(() => {
    let active = true;
    setNextStep(null);
    void registerCasePlay(caseId);
    loadProgress(caseId).then((progress) => {
      if (active) setIsSolved(progress.is_solved);
    });
    const refreshNextStep = (progress?: Partial<PlayerProgress>) => {
      void loadNextInvestigationStep(caseId, progress)
        .then((step) => {
          if (active) setNextStep(step);
        })
        .catch((error: unknown) => {
          if (active) {
            console.error(
              'Không thể xác định bước điều tra tiếp theo:',
              error instanceof Error ? error.message : error
            );
          }
        });
    };
    refreshNextStep();

    const handleProgressUpdate = (event: Event) => {
      const progress = (event as CustomEvent<Partial<PlayerProgress>>).detail;
      if (progress?.case_id === caseId && progress.is_solved) setIsSolved(true);
      if (progress?.case_id === caseId) {
        refreshNextStep(progress);
      }
    };

    window.addEventListener('case-progress-updated', handleProgressUpdate);
    return () => {
      active = false;
      window.removeEventListener('case-progress-updated', handleProgressUpdate);
    };
  }, [caseId]);

  const openArchive = async () => {
    setArchiveLoading(true);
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
      setArchiveLoading(false);
    }
  };

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 shadow-lg shadow-black/20 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-3 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <BackButton href="/home" label="Trang chủ" />
          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            {isSolved && (
              <button
                type="button"
                onClick={openArchive}
                disabled={archiveLoading}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-2 py-2 text-[9px] font-black uppercase tracking-wide text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-60 sm:px-3 sm:text-[10px]"
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>{archiveLoading ? 'Đang mở...' : 'ĐỌC LẠI HỒ SƠ VỤ ÁN'}</span>
              </button>
            )}
            {isEasyCase && (
              <button
                type="button"
                onClick={() => setShowGuide(true)}
                className="min-h-11 rounded-lg border border-amber-400/40 bg-amber-400/10 px-2 py-2 text-[9px] font-black uppercase tracking-wide text-amber-100 transition hover:bg-amber-400/20 sm:px-3 sm:text-[10px]"
              >
                Hướng dẫn
              </button>
            )}
            <AudioToggle />
            <div className="flex min-h-11 flex-col justify-center rounded-lg border border-amber-400/25 bg-amber-400/10 px-2 py-1 sm:px-3">
              <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Casedesk
              </span>
              <span className="text-[10px] font-black uppercase tracking-[0.12em] text-amber-200 sm:text-xs sm:tracking-[0.16em]">
                Hồ sơ {caseId}
              </span>
            </div>
          </div>
        </div>

        <div className="relative min-w-0 lg:max-w-[64%]">
          <nav
            ref={navRef}
            aria-label={`Điều hướng vụ án ${caseId}`}
            className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-track]:bg-slate-900"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = pathname === tab.href;
              const isRecommended = nextStep?.key === tab.stepKey;

              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  ref={isActive ? activeTabRef : undefined}
                  onClick={() => playSoundEffect('click')}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={`${tab.label}${isRecommended ? ' — bước tiếp theo được đề xuất' : ''}`}
                  className={`relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    isRecommended
                      ? 'border-amber-400/60 bg-amber-400/10 text-amber-200'
                      : isActive
                        ? 'border-amber-400/50 bg-amber-400/10 text-amber-200 shadow-[inset_0_0_18px_rgba(245,158,11,0.08)]'
                        : 'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-900 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {isRecommended && (
                    <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black text-amber-100">
                      TIẾP
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          {canScrollRight && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 flex items-center gap-1 bg-gradient-to-l from-slate-950 via-slate-950/95 to-transparent pl-8 pr-1 text-[10px] font-bold text-amber-200"
            >
              Kéo để xem thêm <ChevronRight className="h-3 w-3" />
            </div>
          )}
        </div>
      </div>
    </header>
    {archiveError && (
      <p role="alert" className="fixed right-3 top-20 z-[80] max-w-sm rounded-lg border border-rose-500/40 bg-slate-950 p-3 text-xs text-rose-200 shadow-xl">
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
    {showGuide && isEasyCase && (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="case-guide-title"
      >
        <div className="w-full max-w-lg rounded-2xl border border-amber-500/40 bg-slate-900 p-5 text-slate-100 shadow-2xl">
          <div className="border-b border-slate-700 pb-3">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-300">
              Hướng dẫn vụ án dễ
            </p>
            <h2 id="case-guide-title" className="mt-1 text-lg font-black text-white">
              {guide.title}
            </h2>
          </div>
          <ol className="mt-4 space-y-2">
            {guide.steps.map((step, index) => (
              <li
                key={step}
                className="flex gap-3 rounded-lg border border-slate-700 bg-slate-950/70 p-3"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-black text-amber-200">
                  {index + 1}
                </span>
                <p className="text-xs leading-relaxed text-slate-200">{step}</p>
              </li>
            ))}
          </ol>
          {databaseGuide && (
            <div className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                Ghi chú của vụ án
              </p>
              <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-200">
                {databaseGuide}
              </p>
            </div>
          )}
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={closeGuide}
              className="rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-300"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
