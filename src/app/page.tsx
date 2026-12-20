'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  FileSearch,
  Fingerprint,
  MessageSquareWarning,
  Microscope,
  Network,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

const DEFAULT_BG_IMAGE = '/images/scenes/kho-so-4.jpg';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Khám nghiệm hiện trường',
    desc: 'Sử dụng đèn pin và đèn UV để soi tìm vật chứng ẩn giấu tại nhiều địa điểm.',
    icon: FileSearch,
    pin: '#5eead4',
  },
  {
    step: '02',
    title: 'Phân tích pháp y',
    desc: 'Đối chiếu dấu vân tay, ADN và phân tích hóa chất trong phòng lab.',
    icon: Microscope,
    pin: '#38bdf8',
  },
  {
    step: '03',
    title: 'Bảng manh mối',
    desc: 'Xâu chuỗi thẻ chứng cứ và nghi phạm bằng dây đỏ để tìm mối liên hệ.',
    icon: Network,
    pin: '#e11d2e',
  },
  {
    step: '04',
    title: 'Thẩm vấn nghi phạm',
    desc: 'Dùng đúng bằng chứng để đối chất và bẻ gãy lời khai ngoại phạm.',
    icon: MessageSquareWarning,
    pin: '#f97316',
  },
  {
    step: '05',
    title: 'Tái hiện dòng thời gian',
    desc: 'Sắp xếp chính xác trình tự sự kiện để khép lại hồ sơ vụ án.',
    icon: Clock,
    pin: '#c08457',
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

function useCountUp(target: number, duration = 1000) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (target <= 0) {
      setValue(0);
      return;
    }
    let start: number | null = null;
    let rafId = 0;

    const tick = (ts: number) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.floor(eased * target));
      if (p < 1) rafId = requestAnimationFrame(tick);
      else setValue(target);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return value;
}

export default function IntroLandingPage() {
  const [stats, setStats] = useState({ caseCount: 0, totalPlays: 0 });
  const [featured, setFeatured] = useState<FeaturedCase>({
    id: 'VA-001',
    title: 'Án mạng ở Bến Cảng',
    subtitle: 'Hiện trường Kho số 4',
    difficulty: 3,
    coverUrl: DEFAULT_BG_IMAGE,
    clueCount: 4,
    suspectCount: 1,
    locationCount: 1,
  });

  useEffect(() => {
    async function loadStatsAndFeatured() {
      const { data: cases } = await supabase
        .from('cases')
        .select('*')
        .eq('status', 'PUBLISHED')
        .order('created_at', { ascending: false });

      if (cases && cases.length > 0) {
        const totalPlays = cases.reduce((s, c) => s + (c.play_count || 0), 0);
        setStats({ caseCount: cases.length, totalPlays });

        const top = cases[0];
        const [{ count: clueCount }, { count: suspectCount }, { count: locCount }] =
          await Promise.all([
            supabase
              .from('clues')
              .select('id', { count: 'exact', head: true })
              .eq('case_id', top.id),
            supabase
              .from('suspects')
              .select('id', { count: 'exact', head: true })
              .eq('case_id', top.id),
            supabase
              .from('locations')
              .select('id', { count: 'exact', head: true })
              .eq('case_id', top.id),
          ]);

        setFeatured({
          id: top.id,
          title: top.title || 'Vụ án mới',
          subtitle: top.subtitle || 'Hồ sơ điều tra đang mở',
          difficulty: top.difficulty || 3,
          coverUrl: top.cover_image_url || DEFAULT_BG_IMAGE,
          clueCount: clueCount || 0,
          suspectCount: suspectCount || 0,
          locationCount: locCount || 1,
        });
      }
    }

    loadStatsAndFeatured();
  }, []);

  const animatedCases = useCountUp(stats.caseCount || 1, 800);
  const animatedPlays = useCountUp(stats.totalPlays, 1200);

  return (
    <div className="font-vn-sans relative min-h-[100dvh] overflow-x-hidden bg-[#06100e] text-[#e8dfd0] antialiased selection:bg-[#e11d2e]/40 selection:text-white">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@500;700;800&display=swap');

        .font-vn-sans {
          font-family: 'Be Vietnam Pro', system-ui, -apple-system, sans-serif;
        }
        .font-vn-mono {
          font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;
        }

        @keyframes flicker {
          0%, 19%, 21%, 23%, 25%, 54%, 56%, 100% { opacity: 1; }
          20%, 22%, 24%, 55% { opacity: 0.72; }
        }
        @keyframes pulseDot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(0.85); }
        }
        .animate-flicker { animation: flicker 7s linear infinite; }
        .animate-pulse-dot { animation: pulseDot 2s ease-in-out infinite; }

        .paper-card {
          background-color: #dfd3bd;
          background-image:
            radial-gradient(rgba(60, 40, 20, 0.06) 1px, transparent 0),
            linear-gradient(180deg, rgba(255,255,255,0.25), rgba(0,0,0,0.06));
          background-size: 4px 4px, 100% 100%;
          color: #1d1712;
          box-shadow:
            0 18px 40px -12px rgba(0, 0, 0, 0.85),
            0 2px 0 rgba(255, 255, 255, 0.15) inset;
        }

        @media (hover: none), (pointer: coarse) {
          .no-touch-hover { transform: none !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-flicker, .animate-pulse-dot { animation: none !important; }
        }
      `}</style>

      {/* ====== ẢNH NỀN PHÒNG ĐIỀU TRA + FALLBACK ÁNH SÁNG ====== */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              radial-gradient(ellipse 55% 45% at 72% 42%, rgba(225,29,46,0.38), transparent 65%),
              radial-gradient(ellipse 45% 40% at 12% 15%, rgba(94,234,212,0.14), transparent 65%),
              linear-gradient(180deg, #071411 0%, #091a16 45%, #1a120c 100%)
            `,
          }}
        />

        <div
          className="absolute inset-0 bg-cover bg-center opacity-50 transition-all duration-700"
          style={{
            backgroundImage: `url('${featured.coverUrl}')`,
          }}
        />

        <div
          className="animate-flicker absolute right-0 top-0 h-full w-[62%] opacity-[0.16]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(180deg, rgba(255,46,61,0.9) 0px, rgba(255,46,61,0.9) 2px, transparent 2px, transparent 11px)',
            maskImage: 'radial-gradient(ellipse at 70% 42%, black 10%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(ellipse at 70% 42%, black 10%, transparent 72%)',
          }}
        />

        <div className="absolute inset-0 bg-gradient-to-b from-[#040b09]/85 via-[#06100e]/72 to-[#050a08]/95" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,#030706_100%)]" />

        <div
          className="absolute inset-0 opacity-[0.06] mix-blend-overlay"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          }}
        />
      </div>

      <div className="relative z-10">
        {/* ====== HEADER ====== */}
        <header className="sticky top-0 z-40 border-b border-teal-900/50 bg-[#050d0b]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5">
            <Link href="/" className="flex min-w-0 items-center gap-2.5 touch-manipulation">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#e11d2e]/50 bg-[#e11d2e]/15 text-[#ff4d5a] shadow-[0_0_18px_rgba(225,29,46,0.25)]">
                <Fingerprint className="h-5 w-5" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[12px] font-black uppercase tracking-[0.16em] text-[#f2e9d8] sm:text-[13px]">
                  Hồ Sơ Điều Tra
                </div>
                <div className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-teal-300/70 sm:block">
                  Hệ thống phá án tương tác
                </div>
              </div>
            </Link>

            <nav className="font-vn-mono hidden items-center gap-6 text-[11px] font-bold uppercase tracking-[0.16em] text-[#9ab8ae] md:flex">
              <a href="#about" className="transition hover:text-[#ff4d5a]">Giới thiệu</a>
              <a href="#workflow" className="transition hover:text-[#ff4d5a]">Quy trình</a>
            </nav>

            <Link
              href="/home"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#ff4d5a]/40 bg-[#e11d2e] px-3.5 py-2.5 text-[11px] font-black uppercase tracking-[0.14em] text-white shadow-[0_0_22px_rgba(225,29,46,0.35)] transition active:scale-[0.97] touch-manipulation sm:px-4 sm:text-xs"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Chơi ngay</span>
            </Link>
          </div>
        </header>

        {/* ====== HERO ====== */}
        <section className="relative border-b border-teal-900/40">
          <div className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pb-20 sm:pt-16 md:pb-24 md:pt-20">
            <div className="grid gap-8 md:grid-cols-12 md:items-center md:gap-10">
              {/* Cột trái */}
              <div className="md:col-span-7">
                <div className="font-vn-mono inline-flex items-center gap-2 rounded-sm border border-teal-400/25 bg-teal-950/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-teal-200 backdrop-blur-sm sm:text-[11px]">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-pulse-dot absolute h-full w-full rounded-full bg-[#ff2e3d]" />
                    <span className="relative h-1.5 w-1.5 rounded-full bg-[#ff2e3d]" />
                  </span>
                  <span>Vụ án nổi bật · Hồ sơ {featured.id}</span>
                </div>

                <h1 className="font-vn-sans mt-5 text-[2rem] font-black leading-[1.12] tracking-tight text-[#f5ecdc] drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)] sm:text-5xl md:text-[3.2rem] lg:text-[3.6rem]">
                  Lần theo dấu vết.
                  <span className="mt-1 block text-[#ff3b49] drop-shadow-[0_0_26px_rgba(225,29,46,0.45)]">
                    Phơi bày sự thật.
                  </span>
                </h1>

                <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#c2cfc9] sm:mt-5 sm:text-base">
                  Trực tiếp khám nghiệm hiện trường bằng đèn pin và đèn UV, phân tích pháp y,
                  nối dây đỏ trên bảng manh mối, thẩm vấn nghi phạm và tái hiện dòng thời gian
                  để khép lại từng hồ sơ vụ án.
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    href="/home"
                    className="group inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-lg bg-[#e11d2e] px-6 py-4 text-sm font-black uppercase tracking-[0.14em] text-white shadow-[0_0_28px_rgba(225,29,46,0.38)] transition duration-200 hover:brightness-110 active:scale-[0.98] touch-manipulation"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Bắt đầu điều tra</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>

                  <a
                    href="#workflow"
                    className="inline-flex min-h-[52px] items-center justify-center rounded-lg border border-teal-400/25 bg-[#081713]/80 px-6 py-4 text-sm font-bold uppercase tracking-[0.12em] text-[#d7e3de] backdrop-blur-sm transition duration-200 hover:border-teal-300/50 hover:text-white active:scale-[0.98] touch-manipulation"
                  >
                    Xem quy trình phá án
                  </a>
                </div>

                {/* Thống kê thực từ Supabase */}
                <div className="mt-9 grid grid-cols-3 gap-2 border-t border-teal-900/50 pt-5 sm:gap-4 sm:pt-6">
                  <div>
                    <div className="font-vn-mono text-2xl font-black tabular-nums text-[#f5ecdc] sm:text-3xl">
                      {animatedCases}
                    </div>
                    <div className="font-vn-mono mt-0.5 text-[9px] uppercase tracking-[0.14em] text-teal-200/60 sm:text-[10px]">
                      Vụ án đang mở
                    </div>
                  </div>
                  <div>
                    <div className="font-vn-mono text-2xl font-black tabular-nums text-teal-300 sm:text-3xl">
                      5
                    </div>
                    <div className="font-vn-mono mt-0.5 text-[9px] uppercase tracking-[0.14em] text-teal-200/60 sm:text-[10px]">
                      Phòng nghiệp vụ
                    </div>
                  </div>
                  <div>
                    <div className="font-vn-mono text-2xl font-black tabular-nums text-[#ff4d5a] sm:text-3xl">
                      {animatedPlays.toLocaleString('en-US')}
                    </div>
                    <div className="font-vn-mono mt-0.5 text-[9px] uppercase tracking-[0.14em] text-teal-200/60 sm:text-[10px]">
                      Lượt phá án
                    </div>
                  </div>
                </div>
              </div>

              {/* Cột phải: Bảng ghim hồ sơ ĐỘNG lấy từ Supabase */}
              <div className="hidden md:col-span-5 md:block">
                <div className="relative mx-auto max-w-sm">
                  <div className="rounded-sm border border-[#3a2618] bg-[#1b120c]/90 p-4 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] backdrop-blur-sm">
                    <div className="font-vn-mono mb-3 flex items-center justify-between text-[10px] tracking-[0.18em] text-[#c08457]">
                      <span>BẢNG HỒ SƠ</span>
                      <span className="text-[#ff4d5a]">● ĐANG MỞ</span>
                    </div>

                    <div className="paper-card relative rotate-[-1.5deg] rounded-sm p-4">
                      <span className="absolute -top-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full border border-red-900 bg-[#e11d2e] shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />

                      <div className="font-vn-mono flex items-center justify-between border-b border-black/20 pb-2 text-[10px] font-bold tracking-widest text-[#5a4634]">
                        <span>HỒ SƠ {featured.id}</span>
                        <span className="text-[#b91c1c]">MẬT</span>
                      </div>

                      <div className="font-vn-mono mt-3 space-y-1.5 text-[11px] text-[#2c2118]">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6b5642]">VỤ ÁN</span>
                          <span className="truncate font-bold">{featured.title}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6b5642]">HIỆN TRƯỜNG</span>
                          <span className="font-bold">
                            {featured.locationCount} địa điểm
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6b5642]">VẬT CHỨNG</span>
                          <span className="font-bold">
                            {featured.clueCount} manh mối
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6b5642]">NGHI PHẠM</span>
                          <span className="font-bold">
                            {featured.suspectCount} đối tượng
                          </span>
                        </div>
                      </div>

                      <div
                        className="pointer-events-none absolute inset-0 rounded-sm opacity-20"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(180deg, rgba(225,29,46,0.55) 0px, rgba(225,29,46,0.55) 2px, transparent 2px, transparent 10px)',
                        }}
                      />
                    </div>

                    <div className="relative h-7">
                      <svg
                        className="absolute left-1/2 top-0 h-full w-24 -translate-x-1/2"
                        viewBox="0 0 100 30"
                      >
                        <path
                          d="M 50 0 Q 62 15 44 30"
                          fill="none"
                          stroke="#e11d2e"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                        />
                      </svg>
                    </div>

                    <div className="paper-card relative ml-auto w-[88%] rotate-[1.8deg] rounded-sm p-3">
                      <span className="absolute -top-1.5 right-6 h-3 w-3 rounded-full bg-teal-300 shadow-[0_0_10px_rgba(94,234,212,0.7)]" />
                      <div className="font-vn-mono text-[9px] font-bold tracking-widest text-[#6b5642]">
                        BỐI CẢNH
                      </div>
                      <p className="font-vn-sans mt-1 text-xs font-bold leading-snug text-[#1d1712]">
                        “{featured.subtitle}”
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ====== WORKFLOW — BẢNG BẰNG CHỨNG ====== */}
        <section id="workflow" className="border-b border-teal-900/40 py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 sm:mb-12">
              <div className="font-vn-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#ff4d5a]">
                § QUY TRÌNH NGHIỆP VỤ
              </div>
              <h2 className="font-vn-sans mt-2 text-2xl font-black text-[#f5ecdc] sm:text-3xl md:text-4xl">
                5 bước trên bảng manh mối.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9db5ad]">
                Mỗi phòng chơi là một khâu nghiệp vụ nối tiếp nhau — hoàn thành đúng
                thứ tự để tự động mở khóa bước kế tiếp.
              </p>
            </div>

            <div className="relative">
              <div className="pointer-events-none absolute left-6 right-6 top-[38px] hidden border-t border-dashed border-[#e11d2e]/60 md:block" />

              <ol className="grid grid-cols-1 gap-4 md:grid-cols-5 md:gap-3">
                {WORKFLOW_STEPS.map((s, idx) => {
                  const Icon = s.icon;
                  const tilt = idx % 2 === 0 ? '-rotate-1' : 'rotate-1';
                  return (
                    <li key={s.step} className="relative">
                      <div
                        className={`paper-card no-touch-hover relative rounded-sm p-4 transition duration-300 md:${tilt} md:hover:rotate-0 md:hover:-translate-y-1`}
                      >
                        <span
                          className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border border-black/30 shadow"
                          style={{ backgroundColor: s.pin }}
                        />

                        <div className="font-vn-mono flex items-center justify-between text-[10px] font-bold tracking-widest text-[#6b5642]">
                          <span>BƯỚC {s.step}</span>
                          <Icon className="h-4 w-4 text-[#3b2c1f]" />
                        </div>

                        <h3 className="font-vn-sans mt-2.5 text-sm font-black leading-snug text-[#1b1510]">
                          {s.title}
                        </h3>
                        <p className="mt-1.5 text-[12px] leading-relaxed text-[#4a3b2c]">
                          {s.desc}
                        </p>

                        <div
                          className="pointer-events-none absolute inset-0 rounded-sm opacity-[0.08]"
                          style={{
                            backgroundImage:
                              'repeating-linear-gradient(180deg, #e11d2e 0px, #e11d2e 2px, transparent 2px, transparent 9px)',
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="mt-10 sm:mt-12">
              <Link
                href="/home"
                className="group inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#e11d2e] px-7 py-4 text-sm font-black uppercase tracking-[0.14em] text-white shadow-[0_0_28px_rgba(225,29,46,0.38)] transition duration-200 hover:brightness-110 active:scale-[0.98] touch-manipulation sm:w-auto"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Vào Hồ Sơ Điều Tra</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </section>

        {/* ====== FEATURES ====== */}
        <section id="about" className="border-b border-teal-900/40 py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 sm:mb-12">
              <div className="font-vn-mono text-[11px] font-bold uppercase tracking-[0.2em] text-teal-300/80">
                § TRONG PHÒNG ĐIỀU TRA
              </div>
              <h2 className="font-vn-sans mt-2 text-2xl font-black text-[#f5ecdc] sm:text-3xl md:text-4xl">
                Công cụ và không khí như thật.
              </h2>
            </div>

            <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
              {[
                {
                  n: '01',
                  t: 'Tuyến tính, tự động chuyển cảnh',
                  d: 'Hoàn thành Hiện trường → Pháp y → Bảng manh mối → Thẩm vấn → Tái hiện dòng thời gian liền mạch.',
                },
                {
                  n: '02',
                  t: 'Đèn pin, UV & dây đỏ',
                  d: 'Soi vật chứng ẩn trên nhiều hiện trường, chạy đối chiếu vân tay/ADN và nối manh mối trực tiếp trên bảng.',
                },
                {
                  n: '03',
                  t: 'Đồng bộ Supabase & Sổ tay',
                  d: 'Toàn bộ vật chứng, dây nối, biên bản thẩm vấn và Sổ tay điều tra đều được lưu tự động để tiếp tục bất cứ lúc nào.',
                },
              ].map((f) => (
                <div
                  key={f.n}
                  className="group rounded-sm border border-teal-900/60 bg-[#081613]/75 p-5 backdrop-blur-sm transition duration-300 hover:border-[#e11d2e]/45 hover:bg-[#0b1d19]/90"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-vn-mono text-[11px] font-black tracking-widest text-[#ff4d5a]">
                      {f.n}
                    </span>
                    <span className="h-px flex-1 bg-teal-800/60 transition group-hover:bg-[#e11d2e]/40" />
                  </div>
                  <h3 className="font-vn-sans mt-3 text-base font-black text-[#f5ecdc]">
                    {f.t}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#9db5ad]">{f.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ====== FINAL CTA ====== */}
        <section className="relative overflow-hidden py-16 sm:py-24">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(225,29,46,0.18),transparent_62%)]" />
          <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
            <ShieldCheck className="mx-auto h-8 w-8 text-[#ff4d5a]" strokeWidth={1.5} />
            <h2 className="font-vn-sans mt-4 text-2xl font-black text-[#f5ecdc] sm:text-3xl md:text-4xl">
              Căn phòng đã sáng đèn.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#a9beb7]">
              Hồ sơ còn thiếu một điều tra viên. Bước vào chọn vụ án và bắt đầu phá án ngay.
            </p>
            <div className="mt-7">
              <Link
                href="/home"
                className="group inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#e11d2e] px-8 py-4 text-sm font-black uppercase tracking-[0.14em] text-white shadow-[0_0_30px_rgba(225,29,46,0.42)] transition duration-200 hover:brightness-110 active:scale-[0.98] touch-manipulation sm:w-auto"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Vào trang chọn hồ sơ</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </section>

        {/* ====== FOOTER ====== */}
        <footer className="border-t border-teal-900/50 bg-[#040908]/85 py-6 pb-24 text-xs text-[#7e9b92] sm:pb-6">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
            <p className="font-vn-mono text-[10px] tracking-wider sm:text-[11px]">
              © 2026 HỒ SƠ ĐIỀU TRA
            </p>
            <div className="font-vn-mono flex items-center gap-5 text-[10px] uppercase tracking-wider sm:text-[11px]">
              <Link href="/privacy" className="transition hover:text-[#f5ecdc]">
                Chính sách bảo mật
              </Link>
              <Link href="/terms" className="transition hover:text-[#f5ecdc]">
                Điều khoản sử dụng
              </Link>
            </div>
          </div>
        </footer>

        {/* ====== STICKY CTA MOBILE ====== */}
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[#e11d2e]/30 bg-[#050d0b]/95 px-4 py-3 backdrop-blur-md sm:hidden">
          <Link
            href="/home"
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-lg bg-[#e11d2e] text-sm font-black uppercase tracking-[0.14em] text-white shadow-[0_0_24px_rgba(225,29,46,0.4)] active:scale-[0.98] touch-manipulation"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Bắt đầu điều tra</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
