'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useAmbientAudio } from '@/components/audio/AmbientAudio';
import { supabase } from '@/lib/supabase';

interface CaseItem {
  id: string;
  code: string;
  title: string;
  description: string;
  difficultyLabel: string;
}

const DESK_TOOLS = [
  {
    id: '01',
    name: 'Khám nghiệm hiện trường',
    shortDesc: 'Soi từng điểm nóng & dấu vết ban đầu',
    eyebrow: 'HIỆN TRƯỜNG • HOTSPOT',
    badge: 'Quan sát trực quan',
    heading: 'Lục soát hiện trường, thu thập vật chứng gốc',
    body: 'Mỗi vụ án mở đầu bằng hiện trường tương tác với nhiều điểm nóng ẩn chứa dấu vết. Nhấp vào từng vị trí để ghi nhận manh mối thô trước khi đối chiếu với lời khai.',
    cards: [
      {
        title: 'Dấu vết ẩn',
        desc: 'Phát hiện chi tiết bất thường bị bỏ sót trong biên bản ban đầu.',
      },
      {
        title: 'Ghim manh mối',
        desc: 'Lưu trực tiếp vật chứng quan trọng lên thanh manh mối để đối chiếu.',
      },
    ],
    tip: 'Mẹo điều tra: Đừng vội kết luận từ cái nhìn đầu tiên — một chi tiết nhỏ ở hiện trường thường lật ngược toàn bộ lời khai.',
  },
  {
    id: '02',
    name: 'Tin nhắn & Lời khai',
    shortDesc: 'Lần theo mốc giờ và điểm mâu thuẫn',
    eyebrow: 'HỒ SƠ LỜI KHAI • TIMELINE',
    badge: 'Đối chiếu chéo',
    heading: 'Bóc tách từng dòng tin nhắn và biên bản hỏi cung',
    body: 'Đọc kỹ lời khai của từng nghi phạm và lịch sử trò chuyện. Những khoảng trống thời gian hoặc chi tiết tự mâu thuẫn chính là kẽ hở.',
    cards: [
      {
        title: 'Mốc thời gian',
        desc: 'So sánh giờ gửi tin nhắn với thời điểm xuất hiện tại hiện trường.',
      },
      {
        title: 'Điểm bất nhất',
        desc: 'Đánh dấu câu trả lời vòng vo để dùng làm cơ sở đối chất.',
      },
    ],
    tip: 'Mẹo điều tra: Kẻ nói dối thường nhớ rất kỹ chi tiết phụ nhưng lại né tránh mốc giờ cụ thể.',
  },
  {
    id: '03',
    name: 'Ảnh Polaroid & EXIF',
    shortDesc: 'Lật ảnh xem metadata thiết bị & tọa độ',
    eyebrow: 'PHÁP Y ẢNH • EXIF',
    badge: 'Dữ liệu ẩn',
    heading: 'Soi thông số kỹ thuật đằng sau mỗi bức ảnh',
    body: 'Ảnh chụp không chỉ có bề mặt. Lật mặt sau hoặc kiểm tra metadata EXIF để biết chính xác thiết bị chụp, thời gian gốc và vị trí GPS.',
    cards: [
      {
        title: 'Metadata thiết bị',
        desc: 'Xác định camera, khẩu độ và dấu hiệu chỉnh sửa thời gian.',
      },
      {
        title: 'Tọa độ & Góc chụp',
        desc: 'Đối chiếu bóng đổ và vị trí địa lý với lời khai ngoại phạm.',
      },
    ],
    tip: 'Mẹo điều tra: Một bức ảnh có thể bị cắt xén, nhưng thông số EXIF thường để lộ sự thật.',
  },
  {
    id: '04',
    name: 'Sao kê & Tài liệu mật',
    shortDesc: 'Lần theo dòng tiền, ghi chú ẩn & hồ sơ ADN',
    eyebrow: 'TÀI CHÍNH • PHÁP Y',
    badge: 'Truy vết dòng tiền',
    heading: 'Theo dấu giao dịch và tài liệu niêm phong',
    body: 'Kiểm tra sao kê ngân hàng, hợp đồng chuyển nhượng và kết quả xét nghiệm ADN để tìm ra động cơ thực sự đằng sau vụ án.',
    cards: [
      {
        title: 'Dòng tiền bất thường',
        desc: 'Phát hiện các khoản chuyển khoản chia nhỏ hoặc đúng vào giờ nhạy cảm.',
      },
      {
        title: 'Tài liệu niêm phong',
        desc: 'Mở khóa báo cáo giám định và ghi chú viết tay bị che khuất.',
      },
    ],
    tip: 'Mẹo điều tra: Khi động cơ còn mơ hồ, hãy nhìn vào ai là người hưởng lợi từ dòng tiền.',
  },
  {
    id: '05',
    name: 'Đối chất nghi phạm',
    shortDesc: 'Chọn đúng vật chứng để bẻ gãy lời khai',
    eyebrow: 'THẨM VẤN • ĐỐI CHẤT',
    badge: 'Phản biện trực diện',
    heading: 'Đưa bằng chứng ra đối chất trực tiếp nghi phạm',
    body: 'Khi phát hiện điểm bất nhất, hãy chọn đúng vật chứng hoặc lời khai mâu thuẫn để buộc nghi phạm phải thừa nhận sự thật.',
    cards: [
      {
        title: 'Bóc trần lời nói dối',
        desc: 'Chỉ đúng bằng chứng phản bác tại thời điểm nghi phạm quanh co.',
      },
      {
        title: 'Mở khóa lời khai mới',
        desc: 'Mỗi lần đối chất thành công sẽ hé lộ thêm động cơ và tình tiết ẩn.',
      },
    ],
    tip: 'Mẹo điều tra: Đọc kỹ từng câu hỏi thẩm vấn trước khi đưa vật chứng để tránh mất lượt.',
  },
  {
    id: '06',
    name: 'Tái hiện & Cấp bậc',
    shortDesc: 'Sắp xếp dòng thời gian & thăng cấp điều tra',
    eyebrow: 'TÁI HIỆN • CẤP BẬC',
    badge: 'Thăng hạng điều tra',
    heading: 'Tái hiện toàn bộ sự kiện và thăng cấp bậc điều tra',
    body: 'Sắp xếp chính xác các mốc sự kiện, chốt kết luận vụ án để mở khóa báo cáo khép án và tích lũy điểm thăng cấp bậc điều tra viên.',
    cards: [
      {
        title: 'Tái hiện dòng thời gian',
        desc: 'Ghép nối chuỗi sự kiện theo đúng trình tự thời gian thực tế.',
      },
      {
        title: 'Cấp bậc điều tra',
        desc: 'Tích lũy điểm phá án để thăng hạng từ Thực tập sinh lên Thám tử trưởng.',
      },
    ],
    tip: 'Mẹo điều tra: Kiểm tra lại toàn bộ manh mối đã ghim trước khi nộp báo cáo khép án.',
  },
];

const MINDSET_ITEMS = [
  {
    num: '01',
    title: 'Quan sát đa lớp',
    desc: 'Đọc hồ sơ vụ án, soi hiện trường, kiểm tra tin nhắn và thông số EXIF của ảnh Polaroid để không bỏ sót dấu vết nhỏ nhất.',
  },
  {
    num: '02',
    title: 'Đối chiếu mâu thuẫn',
    desc: 'Ghép dòng thời gian giao dịch ngân hàng, lời khai và tài liệu mật để phát hiện những chi tiết tự mâu thuẫn.',
  },
  {
    num: '03',
    title: 'Đối chất & Loại trừ',
    desc: 'Đưa đúng bằng chứng ra đối chất trực tiếp và loại trừ từng nghi phạm thiếu động cơ.',
  },
  {
    num: '04',
    title: 'Kết luận & Thăng hạng',
    desc: 'Trả lời chuẩn xác các Trọng điểm để mở khóa báo cáo khép án, nhận xếp hạng và thăng cấp bậc điều tra.',
  },
];

const HOW_TO_PLAY_STEPS = [
  {
    num: '01',
    title: 'Bóc niêm phong hồ sơ',
    desc: 'Đọc tóm tắt vụ án, mã hồ sơ, độ khó và chuẩn bị bước vào bàn điều tra để tích lũy điểm cấp bậc.',
  },
  {
    num: '02',
    title: 'Thu thập vật chứng',
    desc: 'Đi qua từng mục: Hiện trường, Tin nhắn, Ảnh Polaroid, Sao kê ngân hàng, Tài liệu mật và Đối chất.',
  },
  {
    num: '03',
    title: 'Ghim & Loại trừ',
    desc: 'Ghim các manh mối đắt giá lên Bảng chứng cứ, đối chiếu lời khai và gạch tên nghi phạm vô tội.',
  },
  {
    num: '04',
    title: 'Trả lời Trọng điểm',
    desc: 'Chốt đáp án cho từng câu hỏi Trọng điểm (dùng gợi ý khi cần) để mở khóa Báo cáo khép án và xếp hạng.',
  },
];

function RevealOnScroll({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-7'
      } ${className}`}
    >
      {children}
    </div>
  );
}

function formatDifficulty(level: number | null | undefined): string {
  if (!level || level <= 2) return 'Dễ';
  if (level === 3) return 'Trung bình';
  return 'Khó';
}

export default function IntroLandingPage() {
  const { startMusic } = useAmbientAudio();
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeToolIdx, setActiveToolIdx] = useState(0);

  const [feedbackName, setFeedbackName] = useState('');
  const [feedbackEmail, setFeedbackEmail] = useState('');
  const [feedbackTopic, setFeedbackTopic] = useState('Góp ý gameplay');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function loadCases() {
      try {
        const { data, error } = await supabase
          .from('cases')
          .select('id, title, subtitle, difficulty')
          .eq('status', 'PUBLISHED')
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (!isActive || !data) return;

        setCases(
          data.map((item, idx) => ({
            id: item.id,
            code: `HS-2026/0${idx + 1}`,
            title: item.title || 'Hồ sơ vụ án',
            description:
              item.subtitle ||
              'Hồ sơ điều tra đang chờ bạn bóc niêm phong và làm rõ sự thật.',
            difficultyLabel: formatDifficulty(item.difficulty),
          })),
        );
      } catch {
        if (isActive) setCases([]);
      } finally {
        if (isActive) setIsLoading(false);
      }
    }

    loadCases();
    return () => {
      isActive = false;
    };
  }, []);

  const activeTool = DESK_TOOLS[activeToolIdx];

  async function handleFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!feedbackMessage.trim()) return;
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: feedbackName,
          email: feedbackEmail,
          topic: feedbackTopic,
          message: feedbackMessage,
        }),
      });
      if (res.ok) {
        setFeedbackSent(true);
        setFeedbackName('');
        setFeedbackEmail('');
        setFeedbackMessage('');
      }
    } catch {
      // ignore network error
    }
  }

  return (
    <div
      className="min-h-screen bg-[#1d150f] text-[#f3ece0] selection:bg-[#d9a84e]/30 selection:text-[#fff8eb]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 25%, rgba(74, 52, 33, 0.38) 0%, rgba(29, 21, 15, 0.98) 72%), linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 48px 48px, 48px 48px',
      }}
    >
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#e5c99b]/10 bg-[#1a120d]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex flex-col leading-none">
            <span
              className="text-lg font-bold tracking-[0.14em] text-[#f7f0e4]"
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              CASEDESK
            </span>
            <span className="mt-1 text-[10px] font-medium tracking-[0.26em] text-[#b89f7d]">
              HỒ SƠ MẬT
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm text-[#c7baa6] md:flex">
            <a href="#case-file" className="transition hover:text-[#f5ebd9]">
              Vụ án
            </a>
            <a href="#ban-dieu-tra" className="transition hover:text-[#f5ebd9]">
              Bàn điều tra
            </a>
            <a href="#tu-duy" className="transition hover:text-[#f5ebd9]">
              Tư duy
            </a>
            <a href="#cach-choi" className="transition hover:text-[#f5ebd9]">
              Cách chơi
            </a>
            <a href="#lien-he" className="transition hover:text-[#f5ebd9]">
              Liên hệ
            </a>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="top"
        className="relative overflow-hidden border-b border-[#e5c99b]/10 px-6 pb-20 pt-16 sm:pb-24 sm:pt-20"
      >
        <div className="pointer-events-none mx-auto max-w-6xl">
          {/* Left Note */}
          <div className="hidden lg:block absolute left-[4%] xl:left-[7%] top-[24%] w-52 -rotate-6 rounded-sm border border-[#d6c8ad] bg-[#ede4d1] p-4 text-[#2c2219] shadow-[0_18px_40px_rgba(0,0,0,0.45)] animate-[casedeskFloat_6s_ease-in-out_infinite]">
            <span className="absolute -top-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[#c93b32] shadow-[0_2px_4px_rgba(0,0,0,0.5)] ring-2 ring-[#f39f98]/40" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8a7760]">
              BIÊN BẢN #04
            </p>
            <p className="mt-1.5 text-sm font-bold text-[#221912]">
              Lời khai bất nhất
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#5e4f3f]">
              Mốc 09:02 không khớp lịch sử chuyển khoản.
            </p>
            <div className="mt-3 space-y-1.5 border-t border-[#d6c8ad] pt-2">
              <div className="h-[2px] w-full bg-[#d3c5aa]" />
              <div className="h-[2px] w-4/5 bg-[#d3c5aa]" />
            </div>
          </div>

          {/* Top Right Note */}
          <div className="hidden lg:block absolute right-[4%] xl:right-[7%] top-[16%] w-52 -rotate-3 rounded-sm border border-[#d6c8ad] bg-[#ede4d1] p-4 text-[#2c2219] shadow-[0_18px_40px_rgba(0,0,0,0.45)] animate-[casedeskFloat_5.5s_ease-in-out_0.8s_infinite]">
            <span className="absolute -top-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[#c93b32] shadow-[0_2px_4px_rgba(0,0,0,0.5)] ring-2 ring-[#f39f98]/40" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8a7760]">
              PHÁP Y · VẬT CHỨNG
            </p>
            <p className="mt-1.5 text-sm font-bold text-[#221912]">
              Kết quả giám định
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#5e4f3f]">
              Đối chiếu dấu vết thu được tại hiện trường.
            </p>
            <div className="mt-3 space-y-1.5 border-t border-[#d6c8ad] pt-2">
              <div className="h-[2px] w-full bg-[#d3c5aa]" />
              <div className="h-[2px] w-3/4 bg-[#d3c5aa]" />
            </div>
          </div>

          {/* Bottom Right Note */}
          <div className="hidden lg:block absolute right-[3%] xl:right-[6%] bottom-[12%] w-52 rotate-3 rounded-sm border border-[#d6c8ad] bg-[#ede4d1] p-4 text-[#2c2219] shadow-[0_18px_40px_rgba(0,0,0,0.45)] animate-[casedeskFloat_6.5s_ease-in-out_1.4s_infinite]">
            <span className="absolute -top-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[#c93b32] shadow-[0_2px_4px_rgba(0,0,0,0.5)] ring-2 ring-[#f39f98]/40" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8a7760]">
              POLAROID · EXIF
            </p>
            <p className="mt-1.5 text-sm font-bold text-[#221912]">
              Ảnh chụp 14:22
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#5e4f3f]">
              Thiết bị ghi nhận khác hoàn toàn lời khai.
            </p>
            <div className="mt-3 space-y-1.5 border-t border-[#d6c8ad] pt-2">
              <div className="h-[2px] w-full bg-[#d3c5aa]" />
              <div className="h-[2px] w-4/5 bg-[#d3c5aa]" />
            </div>
          </div>
        </div>

        <div className="relative z-10 mx-auto max-w-3xl text-center animate-[casedeskFadeUp_600ms_ease-out]">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c8b9a3]">
            <span className="h-2 w-2 rounded-full bg-[#d94b3d]" />
            GAME GIẢI MÃ TRINH THÁM TRỰC TUYẾN
          </div>

          <h1
            className="mt-6 text-4xl font-bold leading-[1.12] tracking-tight text-[#f6efe2] sm:text-6xl md:text-[64px]"
            style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
          >
            Mỗi bằng chứng
            <br />
            đều cất giấu{' '}
            <span className="italic text-[#dfb04f]">sự thật.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#bcae99] sm:text-lg">
            CaseDesk đưa bạn vào bàn làm việc của một điều tra viên thực thụ: khám nghiệm
            hiện trường, soi thông số EXIF trên ảnh Polaroid, truy vết sao kê ngân hàng, đối
            chất nghi phạm và ghép nối manh mối để khép từng vụ án hóc búa.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/home"
              onClick={startMusic}
              className="group inline-flex items-center gap-2 rounded-md bg-[#dfb04f] px-6 py-3 text-sm font-semibold text-[#1e150e] shadow-[0_10px_28px_rgba(223,176,79,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#e8bd63] active:scale-[0.98]"
            >
              Mở kho hồ sơ vụ án
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>

            <a
              href="#ban-dieu-tra"
              className="inline-flex items-center rounded-md border border-[#e5c99b]/25 bg-[#261c14]/70 px-6 py-3 text-sm font-medium text-[#e9dfd0] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#dfb04f]/60 hover:bg-[#2f2319] active:scale-[0.98]"
            >
              Khám phá bàn điều tra
            </a>
          </div>

          <div className="mx-auto mt-14 max-w-2xl border-t border-[#e5c99b]/15 pt-8">
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              <div>
                <div
                  className="text-2xl font-bold text-[#f6efe2]"
                  style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
                >
                  {cases.length > 0 ? cases.length : 4}
                </div>
                <div className="mt-1 text-xs text-[#a59580]">Vụ án đang mở</div>
              </div>
              <div>
                <div
                  className="text-2xl font-bold text-[#f6efe2]"
                  style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
                >
                  6 công cụ
                </div>
                <div className="mt-1 text-xs text-[#a59580]">Hồ sơ &amp; vật chứng</div>
              </div>
              <div>
                <div
                  className="text-2xl font-bold text-[#f6efe2]"
                  style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
                >
                  5 bước
                </div>
                <div className="mt-1 text-xs text-[#a59580]">Quy trình phá án</div>
              </div>
              <div>
                <div
                  className="text-2xl font-bold text-[#f6efe2]"
                  style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
                >
                  Cấp bậc
                </div>
                <div className="mt-1 text-xs text-[#a59580]">Thăng hạng điều tra</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Case Files Grid (Manila Folder Cards) */}
      <section id="case-file" className="border-b border-[#e5c99b]/10 px-6 py-16 sm:py-20">
        <RevealOnScroll className="mx-auto max-w-6xl">
          {isLoading ? (
            <div className="rounded-lg border border-[#e5c99b]/15 bg-[#251b14]/70 p-8 text-sm text-[#bcae99]">
              Đang tải kho hồ sơ vụ án...
            </div>
          ) : cases.length === 0 ? (
            <div className="rounded-lg border border-[#e5c99b]/15 bg-[#251b14]/70 p-8 text-sm text-[#bcae99]">
              Chưa có vụ án nào được xuất bản.
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {cases.map((item, idx) => (
                <div
                  key={item.id}
                  className="group relative flex flex-col justify-between rounded-sm border border-[#d6c6a5] bg-[#e9dcc0] p-6 text-[#271d14] shadow-[0_18px_36px_rgba(0,0,0,0.4)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_48px_rgba(0,0,0,0.55)]"
                >
                  {/* Top folder bar */}
                  <div>
                    <div className="flex items-center justify-between border-b border-[#cfc09e] pb-2 text-[11px] font-semibold tracking-[0.14em] text-[#837057]">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      <span>{item.code}</span>
                    </div>

                    {/* Red Stamp */}
                    <div className="mt-2 flex justify-end">
                      <span className="-rotate-3 border border-[#b5453b]/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#b5453b]">
                        HỒ SƠ MẬT
                      </span>
                    </div>

                    <h3
                      className="mt-1 text-xl font-bold leading-snug text-[#21170f]"
                      style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
                    >
                      {item.title}
                    </h3>

                    <p className="mt-3 text-xs leading-relaxed text-[#5c4c3b]">
                      {item.description}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-2">
                      <span className="rounded-sm border border-[#c7b693] bg-[#dfd1b2] px-2 py-0.5 text-[11px] text-[#514233]">
                        Độ khó: {item.difficultyLabel}
                      </span>
                      <span className="rounded-sm border border-[#c7b693] bg-[#dfd1b2] px-2 py-0.5 text-[11px] text-[#514233]">
                        Đối chất nghi phạm
                      </span>
                      <span className="rounded-sm border border-[#c7b693] bg-[#dfd1b2] px-2 py-0.5 text-[11px] text-[#514233]">
                        Cộng điểm cấp bậc
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 border-t border-[#cfc09e] pt-4">
                    <Link
                      href="/home"
                      onClick={startMusic}
                      className="flex items-center justify-between text-xs font-bold text-[#241a12] transition hover:text-[#9c6b19]"
                    >
                      <span>Mở hồ sơ điều tra</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </RevealOnScroll>
      </section>

      {/* Section 2: Bàn điều tra có gì? */}
      <section id="ban-dieu-tra" className="border-b border-[#e5c99b]/10 px-6 py-16 sm:py-24">
        <RevealOnScroll className="mx-auto max-w-6xl">
          <div className="flex flex-col justify-between gap-4 border-b border-[#e5c99b]/15 pb-8 md:flex-row md:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#b89f7d]">
                BÊN TRONG TRÒ CHƠI
              </p>
              <h2
                className="mt-2 text-3xl font-bold text-[#f6efe2] sm:text-4xl"
                style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
              >
                Bàn điều tra có gì?
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[#bcae99] sm:text-sm">
              Không chỉ đọc chữ—bạn trực tiếp thao tác trên 6 loại hồ sơ và công cụ nghiệp
              vụ để tìm ra hung thủ và động cơ thật sự.
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            {/* Left 6 Tabs */}
            <div className="space-y-3 lg:col-span-4">
              {DESK_TOOLS.map((tool, index) => {
                const isActive = index === activeToolIdx;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setActiveToolIdx(index)}
                    className={`w-full rounded-sm border p-4 text-left transition-all duration-200 active:scale-[0.99] ${
                      isActive
                        ? 'border-[#dfb04f]/70 bg-[#2b2017] shadow-[0_8px_20px_rgba(0,0,0,0.3)]'
                        : 'border-[#e5c99b]/15 bg-[#201710] hover:border-[#e5c99b]/35 hover:bg-[#251b13]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-xs font-semibold text-[#dfb04f]">
                        {tool.id}
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-[#f6efe2]">
                          {tool.name}
                        </div>
                        <div className="mt-1 text-xs text-[#9e8e79]">
                          {tool.shortDesc}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Detail Panel */}
            <div
              key={activeTool.id}
              className="rounded-sm border border-[#e5c99b]/15 bg-[#201710] p-6 sm:p-8 lg:col-span-8 animate-[casedeskPanelFade_240ms_ease-out]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#dfb04f]">
                  {activeTool.eyebrow}
                </span>
                <span className="rounded-full border border-[#e5c99b]/20 px-3 py-1 text-[11px] text-[#c7baa6]">
                  {activeTool.badge}
                </span>
              </div>

              <h3
                className="mt-5 text-2xl font-bold text-[#f6efe2] sm:text-3xl"
                style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
              >
                {activeTool.heading}
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-[#bcae99]">
                {activeTool.body}
              </p>

              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                {activeTool.cards.map((c) => (
                  <div
                    key={c.title}
                    className="rounded-sm border border-[#e5c99b]/15 bg-[#271c14] p-5"
                  >
                    <h4 className="text-sm font-semibold text-[#f6efe2]">
                      {c.title}
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#a89882]">
                      {c.desc}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 border-l-2 border-[#dfb04f] bg-[#2a1f16] px-4 py-3 text-xs italic text-[#d5c7b2]">
                {activeTool.tip}
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* Section 3: Game rèn luyện tư duy như thế nào? */}
      <section id="tu-duy" className="border-b border-[#e5c99b]/10 px-6 py-16 sm:py-24">
        <RevealOnScroll className="mx-auto max-w-6xl">
          <div className="flex flex-col justify-between gap-4 border-b border-[#e5c99b]/15 pb-8 md:flex-row md:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#b89f7d]">
                PHƯƠNG PHÁP ĐIỀU TRA
              </p>
              <h2
                className="mt-2 max-w-lg text-3xl font-bold text-[#f6efe2] sm:text-4xl"
                style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
              >
                Game rèn luyện tư duy như thế nào?
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[#bcae99] sm:text-sm">
              Không chỉ đoán mò đáp án—mọi kết luận trong CaseDesk đều đòi hỏi bằng chứng
              xác thực và lập luận chặt chẽ.
            </p>
          </div>

          <div className="mt-10 grid border border-[#e5c99b]/15 md:grid-cols-2 lg:grid-cols-4">
            {MINDSET_ITEMS.map((item, idx) => (
              <div
                key={item.num}
                className={`p-7 ${
                  idx < MINDSET_ITEMS.length - 1
                    ? 'border-b border-[#e5c99b]/15 lg:border-b-0 lg:border-r'
                    : ''
                }`}
              >
                <div
                  className="text-xl font-bold text-[#dfb04f]"
                  style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
                >
                  {item.num}
                </div>
                <h3 className="mt-6 text-base font-semibold text-[#f6efe2]">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#bcae99]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* Section 4: Cách chơi chi tiết */}
      <section id="cach-choi" className="border-b border-[#e5c99b]/10 px-6 py-16 sm:py-24">
        <RevealOnScroll className="mx-auto max-w-6xl">
          <div className="flex flex-col justify-between gap-4 border-b border-[#e5c99b]/15 pb-8 md:flex-row md:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#b89f7d]">
                QUY TRÌNH PHÁ ÁN
              </p>
              <h2
                className="mt-2 text-3xl font-bold text-[#f6efe2] sm:text-4xl"
                style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
              >
                Cách chơi chi tiết
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[#bcae99] sm:text-sm">
              Mỗi vụ án là một hành trình khép kín từ lúc bóc niêm phong hồ sơ đến khi
              nhận báo cáo khép án.
            </p>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {HOW_TO_PLAY_STEPS.map((step) => (
              <div key={step.num}>
                <div className="mb-4 flex items-center">
                  <div className="h-[1px] flex-1 bg-[#e5c99b]/25" />
                  <span className="h-2 w-2 rounded-full bg-[#dfb04f]" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-semibold text-[#dfb04f]">
                    {step.num}
                  </span>
                  <h3 className="text-sm font-semibold text-[#f6efe2]">
                    {step.title}
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#bcae99]">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* Section 5: Liên hệ & Phản hồi */}
      <section id="lien-he" className="border-b border-[#e5c99b]/10 px-6 py-16 sm:py-24">
        <RevealOnScroll className="mx-auto max-w-5xl rounded-sm border border-[#e5c99b]/10 bg-[#231a13]/85 p-8 sm:p-12">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#b89f7d]">
                LIÊN HỆ &amp; PHẢN HỒI
              </p>
              <h2
                className="mt-2 text-3xl font-bold leading-tight text-[#f6efe2] sm:text-4xl"
                style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
              >
                Giúp CaseDesk trở nên tốt hơn.
              </h2>
              <p className="mt-4 text-xs leading-relaxed text-[#bcae99] sm:text-sm">
                Gửi báo lỗi, ý tưởng vụ án mới hoặc đề xuất hợp tác. Mọi phản hồi được
                lưu trực tiếp vào hệ thống tiếp nhận của đội ngũ phát triển.
              </p>

              <div className="mt-6 border-l-2 border-[#dfb04f] pl-4 text-xs text-[#c7baa6]">
                <p className="font-semibold text-[#f3ece0]">
                  Phản hồi thường được xem xét trong 24–48 giờ.
                </p>
                <p className="mt-1 text-[#9e8e79]">
                  Không cần đăng nhập tài khoản để gửi góp ý.
                </p>
              </div>
            </div>

            <div className="rounded-sm border border-[#e5c99b]/15 bg-[#1c140e] p-6 lg:col-span-7">
              <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] text-[#b89f7d]">Họ tên</label>
                    <input
                      type="text"
                      value={feedbackName}
                      onChange={(e) => setFeedbackName(e.target.value)}
                      placeholder="Tên của bạn"
                      className="mt-1.5 w-full rounded-sm border border-[#e5c99b]/20 bg-[#251b14] px-3 py-2 text-xs text-[#f3ece0] placeholder:text-[#7c6d5a] focus:border-[#dfb04f] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#b89f7d]">Email</label>
                    <input
                      type="email"
                      value={feedbackEmail}
                      onChange={(e) => setFeedbackEmail(e.target.value)}
                      placeholder="ban@example.com"
                      className="mt-1.5 w-full rounded-sm border border-[#e5c99b]/20 bg-[#251b14] px-3 py-2 text-xs text-[#f3ece0] placeholder:text-[#7c6d5a] focus:border-[#dfb04f] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[#b89f7d]">Chủ đề</label>
                  <select
                    value={feedbackTopic}
                    onChange={(e) => setFeedbackTopic(e.target.value)}
                    className="mt-1.5 w-full rounded-sm border border-[#e5c99b]/20 bg-[#251b14] px-3 py-2 text-xs text-[#f3ece0] focus:border-[#dfb04f] focus:outline-none"
                  >
                    <option value="Góp ý gameplay">Góp ý gameplay</option>
                    <option value="Báo lỗi">Báo lỗi</option>
                    <option value="Ý tưởng vụ án mới">Ý tưởng vụ án mới</option>
                    <option value="Đề xuất hợp tác">Đề xuất hợp tác</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[#b89f7d]">Nội dung</label>
                  <textarea
                    rows={4}
                    required
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    placeholder="Hãy mô tả chi tiết góp ý hoặc ý tưởng vụ án của bạn..."
                    className="mt-1.5 w-full rounded-sm border border-[#e5c99b]/20 bg-[#251b14] px-3 py-2 text-xs text-[#f3ece0] placeholder:text-[#7c6d5a] focus:border-[#dfb04f] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-sm bg-[#dfb04f] py-2.5 text-xs font-semibold text-[#1e150e] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#e8bd63] active:scale-[0.98]"
                >
                  Gửi phản hồi
                </button>

                {feedbackSent && (
                  <p className="text-center text-xs text-[#dfb04f]">
                    Cảm ơn bạn! Phản hồi đã được ghi nhận.
                  </p>
                )}
              </form>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* Footer */}
      <footer className="bg-[#16100b] px-6 py-10 text-xs text-[#9c8d79]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 border-b border-[#e5c99b]/10 pb-8 sm:flex-row sm:items-center">
          <div className="flex flex-col leading-none">
            <span
              className="text-base font-bold tracking-[0.14em] text-[#e8dfd0]"
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              CASEDESK
            </span>
            <span className="mt-1 text-[9px] tracking-[0.26em] text-[#8d7c67]">
              HỒ SƠ MẬT
            </span>
          </div>

          <p className="text-xs text-[#9c8d79]">
            Game giải mã trinh thám — tư duy, bằng chứng và sự thật.
          </p>

          <div className="flex items-center gap-6">
            <Link href="/privacy" className="transition hover:text-[#f3ece0]">
              Chính sách bảo mật
            </Link>
            <Link href="/terms" className="transition hover:text-[#f3ece0]">
              Điều khoản sử dụng
            </Link>
            <Link
              href="/home"
              onClick={startMusic}
              className="font-medium text-[#dfb04f] transition hover:text-[#f0c76e]"
            >
              Chọn vụ án →
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-6 max-w-6xl text-center text-[11px] text-[#7a6b59]">
          © 2026 CaseDesk VietNam. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
