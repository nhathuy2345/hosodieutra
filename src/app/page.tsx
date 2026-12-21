'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, Fingerprint } from 'lucide-react';
import { useAmbientAudio } from '@/components/audio/AmbientAudio';
import { supabase } from '@/lib/supabase';

const DEFAULT_COVER_IMAGE = '/images/scenes/kho-so-4.jpg';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Khám nghiệm',
    description: 'Rà từng góc hiện trường. Dấu vết nhỏ nhất cũng có thể đổi hướng điều tra.',
  },
  {
    step: '02',
    title: 'Phân tích',
    description: 'Đưa vật chứng vào phòng pháp y và kiểm tra điều lời khai còn bỏ ngỏ.',
  },
  {
    step: '03',
    title: 'Kết nối',
    description: 'Đặt chứng cứ cạnh nhau, tìm mối liên hệ và những điểm không khớp.',
  },
  {
    step: '04',
    title: 'Đối chất',
    description: 'Chọn đúng bằng chứng để thử thách lời khai của từng nghi phạm.',
  },
  {
    step: '05',
    title: 'Tái hiện',
    description: 'Sắp xếp các sự kiện. Chỉ kết luận khi mọi chi tiết cùng khớp.',
  },
];

interface FeaturedCase {
  id: string;
  title: string;
  subtitle: string;
  difficulty: number;
  coverUrl: string;
  clueCount: number;
  suspectCount: number;
  locationCount: number;
}

export default function IntroLandingPage() {
  const { startMusic } = useAmbientAudio();
  const [featured, setFeatured] = useState<FeaturedCase | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [spotlightActive, setSpotlightActive] = useState(false);

  function trackSpotlight(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') return;

    event.currentTarget.style.setProperty('--spot-x', `${event.clientX}px`);
    event.currentTarget.style.setProperty('--spot-y', `${event.clientY}px`);
  }

  useEffect(() => {
    let isActive = true;

    async function loadFeaturedCase() {
      try {
        const { data: cases, error } = await supabase
          .from('cases')
          .select('*')
          .eq('status', 'PUBLISHED')
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (!isActive) return;

        const latestCase = cases?.[0];
        if (!latestCase) {
          setFeatured(null);
          return;
        }

        const [clues, suspects, locations] = await Promise.all([
          supabase
            .from('clues')
            .select('id', { count: 'exact', head: true })
            .eq('case_id', latestCase.id),
          supabase
            .from('suspects')
            .select('id', { count: 'exact', head: true })
            .eq('case_id', latestCase.id),
          supabase
            .from('locations')
            .select('id', { count: 'exact', head: true })
            .eq('case_id', latestCase.id),
        ]);

        const countError = clues.error || suspects.error || locations.error;
        if (countError) throw countError;
        if (!isActive) return;

        setFeatured({
          id: latestCase.id,
          title: latestCase.title || 'Vụ án mới',
          subtitle: latestCase.subtitle || 'Hồ sơ đang chờ điều tra',
          difficulty: latestCase.difficulty || 3,
          coverUrl: latestCase.cover_image_url || DEFAULT_COVER_IMAGE,
          clueCount: clues.count ?? 0,
          suspectCount: suspects.count ?? 0,
          locationCount: locations.count ?? 0,
        });
      } catch (error) {
        if (isActive) {
          setLoadError(
            error instanceof Error ? error.message : 'Không thể tải hồ sơ vụ án.',
          );
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    }

    loadFeaturedCase();
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)
    ) {
      return;
    }

    const elements = Array.from(
      document.querySelectorAll<HTMLElement>('[data-scroll-reveal]'),
    );
    if (elements.length === 0) return;

    elements.forEach((element) => {
      const order = Number(element.dataset.scrollRevealOrder ?? 0);
      element.style.setProperty('--scroll-reveal-delay', `${order * 90}ms`);
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) return;

          const element = entry.target;
          element.dataset.scrollRevealed = 'true';
          observer.unobserve(element);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );

    document.documentElement.classList.add('scroll-reveal-ready');
    elements.forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove('scroll-reveal-ready');
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const parallaxLayer = document.querySelector<HTMLElement>('[data-hero-parallax]');
    if (!parallaxLayer) return;

    let frameId = 0;
    const updateParallax = () => {
      if (frameId) return;

      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        const { top, height } = parallaxLayer.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, -top / Math.max(height, window.innerHeight)));
        parallaxLayer.style.setProperty(
          '--hero-parallax-y',
          `${Math.round(progress * 44)}px`,
        );
      });
    };

    window.addEventListener('scroll', updateParallax, { passive: true });
    window.addEventListener('resize', updateParallax);
    updateParallax();

    return () => {
      window.removeEventListener('scroll', updateParallax);
      window.removeEventListener('resize', updateParallax);
      window.cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <div
      className="min-h-dvh overflow-x-hidden bg-[#080b0f] text-[#eee9df] selection:bg-amber-400/30"
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setSpotlightActive(true);
      }}
      onPointerMove={trackSpotlight}
      onPointerLeave={() => setSpotlightActive(false)}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-30 hidden transition-opacity duration-200 md:block ${
          spotlightActive ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle 240px at var(--spot-x, 50vw) var(--spot-y, 50vh), rgba(255, 247, 215, 0.13) 0%, rgba(255, 247, 215, 0.05) 42%, rgba(8, 11, 15, 0.1) 76%, rgba(8, 11, 15, 0.16) 100%), rgba(8, 11, 15, 0.025)',
        }}
      >
        <span className="absolute left-[var(--spot-x,50vw)] top-[var(--spot-y,50vh)] h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-200/50 shadow-[0_0_24px_rgba(245,158,11,0.2)]" />
      </div>

      <header className="relative z-20 border-b border-white/10 bg-[#080b0f]/65 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-5 px-4 sm:px-7 lg:px-10">
          <Link href="/" className="flex items-center gap-3">
            <Fingerprint className="h-6 w-6 text-amber-300" strokeWidth={1.5} />
            <span className="text-sm font-bold tracking-[0.08em] text-[#f4ecda] sm:text-base">
              HỒ SƠ ĐIỀU TRA
            </span>
          </Link>

          <nav className="hidden items-center gap-8 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400 md:flex">
            <a href="#story" className="transition hover:text-amber-200">Trò chơi</a>
            <a href="#case-file" className="transition hover:text-amber-200">Vụ án</a>
            <a href="#gameplay" className="transition hover:text-amber-200">Cách chơi</a>
          </nav>

          <Link
            href="/home"
            onClick={startMusic}
            className="inline-flex h-10 items-center gap-2 border border-amber-300/50 bg-amber-300 px-4 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#19170f] transition hover:bg-amber-200"
          >
            Chơi ngay <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main>
        <section
          id="top"
          className="relative isolate flex min-h-[calc(100svh-72px)] items-center overflow-hidden border-b border-white/10"
        >
          <div
            data-hero-parallax
            aria-hidden="true"
            className="hero-parallax-layer absolute -inset-[6%] -z-10"
          >
            <img
              src="/images/home-bg.jpg"
              alt=""
              className="h-full w-full object-cover object-center"
            />
          </div>
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#080b0f]/95 via-[#080b0f]/78 to-[#080b0f]/35" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#080b0f]/90 via-transparent to-[#080b0f]/25" />

          <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16 lg:px-10 lg:py-20">
            <div className="max-w-3xl" data-scroll-reveal="hero-copy">
              <p className="inline-flex items-center gap-3 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-200 sm:text-xs">
                <span className="h-px w-8 bg-[#a54439]" />
                Trò chơi trinh thám tương tác
              </p>
              <h1 className="mt-6 text-5xl font-bold leading-[0.98] tracking-normal text-[#f4ecda] sm:text-6xl lg:text-7xl xl:text-8xl">
                Mọi lời khai
                <span className="mt-2 block text-amber-300">đều có kẽ hở.</span>
              </h1>
              <p className="mt-6 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
                Bước vào hiện trường, lần theo chứng cứ và tự tìm ra điều đã thực sự xảy ra.
                Ở đây, sự thật không được trao sẵn — bạn phải chứng minh nó.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/home"
                  onClick={startMusic}
                  className="inline-flex min-h-12 items-center justify-center gap-3 border border-[#a54439] bg-[#842f2b] px-6 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#fff8ed] transition hover:bg-[#6e2723] sm:text-xs"
                >
                  Bắt đầu điều tra <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#gameplay"
                  className="inline-flex min-h-12 items-center justify-center gap-3 border border-white/25 bg-black/20 px-6 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-200 transition hover:border-amber-200/60 hover:text-amber-100 sm:text-xs"
                >
                  Xem cách chơi <ArrowDown className="h-4 w-4" />
                </a>
              </div>

              <div className="mt-12 flex items-center gap-4 border-t border-white/15 pt-4 text-[10px] font-mono uppercase tracking-[0.14em] text-slate-400">
                <span className="text-[#c05a49]">Không có gợi ý sẵn</span>
                <span className="h-1 w-1 bg-slate-600" />
                <span>Chỉ có chứng cứ và suy luận</span>
              </div>
            </div>

            <aside
              id="case-file"
              className="relative mx-auto w-full max-w-sm lg:mt-16"
              data-scroll-reveal="hero-file"
            >
              <div className="mb-3 flex items-center justify-between border-b border-amber-200/30 pb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-amber-100/80">
                <span>Hồ sơ gần nhất</span>
                <span>{featured?.id ?? 'CASE FILE'}</span>
              </div>

              {isLoading ? (
                <div className="aspect-[4/5] animate-pulse border border-white/15 bg-white/5" />
              ) : featured ? (
                <>
                  <div className="group relative aspect-[4/5] overflow-hidden border border-white/20 bg-[#15191b]">
                    <img
                      src={featured.coverUrl}
                      alt={`Ảnh hiện trường: ${featured.title}`}
                      className="hero-case-image h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080b0f] via-transparent to-black/10" />
                    <span className="absolute left-3 top-3 border border-[#c05a49]/70 bg-[#271b19]/85 px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#e5a89a]">
                      Đang điều tra
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-amber-200">
                        {featured.subtitle}
                      </p>
                      <h2 className="mt-2 text-2xl font-bold leading-tight text-white">
                        {featured.title}
                      </h2>
                      <p className="mt-3 border-t border-white/20 pt-3 font-mono text-[9px] uppercase tracking-wide text-slate-300">
                        {featured.clueCount} manh mối <span className="mx-1 text-[#c05a49]">/</span>
                        {featured.suspectCount} nghi phạm <span className="mx-1 text-[#c05a49]">/</span>
                        {featured.locationCount} địa điểm
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-right font-mono text-[9px] uppercase tracking-[0.14em] text-slate-500">
                    Độ khó hồ sơ · {featured.difficulty}/5
                  </p>
                </>
              ) : loadError ? (
                <div
                  role="alert"
                  className="flex min-h-64 flex-col justify-center border border-[#a54439]/50 bg-[#271b19]/75 p-6"
                >
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#e5a89a]">
                    Không tải được hồ sơ từ Supabase
                  </p>
                  <p className="mt-3 break-words text-sm leading-6 text-slate-300">{loadError}</p>
                </div>
              ) : (
                <div className="flex min-h-64 flex-col justify-center border border-white/15 bg-black/25 p-6">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-amber-200">
                    Chưa có hồ sơ công khai
                  </p>
                  <p className="mt-3 text-xl font-bold text-white">
                    Vụ án tiếp theo đang được chuẩn bị.
                  </p>
                </div>
              )}
            </aside>
          </div>

        </section>

        <section id="story" className="border-b border-white/10 bg-[#101316] py-16 sm:py-20">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-7 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:px-10">
            <div data-scroll-reveal>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c05a49]">
                Bạn không đứng ngoài câu chuyện
              </p>
              <h2 className="mt-4 max-w-md text-3xl font-bold leading-tight text-[#f4ecda] sm:text-4xl">
                Bạn là người phải tìm ra sự thật.
              </h2>
            </div>
            <div className="border-l border-amber-300/30 pl-5 sm:pl-7" data-scroll-reveal>
              <p className="text-base leading-8 text-slate-300">
                Một hiện trường chưa được giải thích. Những lời khai không hoàn toàn khớp nhau.
                Mỗi vật chứng mở ra một hướng mới — và cũng có thể khiến bạn nghi ngờ kết luận
                vừa tìm được.
              </p>
              <p className="mt-4 text-sm leading-7 text-slate-400">
                Hãy quan sát, đặt câu hỏi, nối các dữ kiện và tự quyết định ai đang nói thật.
                Không có lựa chọn nào thay bạn suy luận.
              </p>
            </div>
          </div>
        </section>

        <section id="gameplay" className="border-b border-white/10 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-7 lg:px-10">
            <div
              className="flex flex-col justify-between gap-5 border-b border-white/15 pb-6 sm:flex-row sm:items-end"
              data-scroll-reveal
            >
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200">
                  Từ hiện trường đến kết luận
                </p>
                <h2 className="mt-3 text-3xl font-bold text-[#f4ecda] sm:text-4xl">
                  Một vụ án. Năm bước điều tra.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-6 text-slate-400">
                Tiến triển bằng những gì bạn tìm thấy, không phải bằng cách nhấn qua hội thoại.
              </p>
            </div>

            <ol className="grid md:grid-cols-2 xl:grid-cols-5">
              {WORKFLOW_STEPS.map((step, index) => (
                <li
                  key={step.step}
                  data-scroll-reveal
                  data-scroll-reveal-order={index}
                  className={`group border-b border-white/10 py-6 pr-5 transition-colors hover:bg-white/[0.025] sm:py-7 ${
                    index > 0 ? 'md:border-l md:pl-5' : ''
                  } xl:border-b-0 ${index > 0 ? 'xl:pl-5' : ''}`}
                >
                  <p className="font-mono text-xs font-bold tracking-[0.14em] text-[#c05a49] transition group-hover:text-amber-200">
                    {step.step}
                  </p>
                  <h3 className="mt-4 text-lg font-bold text-[#eee9df]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="relative overflow-hidden bg-[#15191b] py-16 sm:py-20">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_50%,rgba(132,47,43,0.18),transparent_48%)]" />
          <div
            className="relative mx-auto flex max-w-7xl flex-col justify-between gap-7 px-4 sm:px-7 md:flex-row md:items-center lg:px-10"
            data-scroll-reveal
          >
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200">
                Hồ sơ đang chờ bạn
              </p>
              <h2 className="mt-3 text-3xl font-bold text-[#f4ecda] sm:text-4xl">
                Sẵn sàng bước vào hiện trường?
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
                Mở hồ sơ, bắt đầu điều tra và tự tìm lời giải cho vụ án đầu tiên.
              </p>
            </div>
            <Link
              href="/home"
              onClick={startMusic}
              className="inline-flex min-h-12 items-center justify-center gap-3 self-start border border-amber-300/60 bg-amber-300 px-6 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#19170f] transition hover:bg-amber-200 md:self-auto sm:text-xs"
            >
              Vào phòng điều tra <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#080b0f]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 font-mono text-[9px] uppercase tracking-[0.12em] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-10">
          <Link href="/" className="flex items-center gap-2 text-slate-300">
            <Fingerprint className="h-4 w-4 text-amber-300" strokeWidth={1.5} />
            Hồ Sơ Điều Tra
          </Link>
          <div className="flex gap-5">
            <Link href="/privacy" className="transition hover:text-slate-200">Chính sách bảo mật</Link>
            <Link href="/terms" className="transition hover:text-slate-200">Điều khoản sử dụng</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
