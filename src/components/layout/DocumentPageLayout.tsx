import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface DocumentSection {
  id: string;
  title: string;
  content: ReactNode;
}

interface DocumentPageLayoutProps {
  documentNumber: string;
  title: string;
  introduction: string;
  updatedAt: string;
  sections: DocumentSection[];
  relatedDocument: {
    href: string;
    label: string;
  };
}

export default function DocumentPageLayout({
  documentNumber,
  title,
  introduction,
  updatedAt,
  sections,
  relatedDocument,
}: DocumentPageLayoutProps) {
  return (
    <div
      className="min-h-dvh overflow-x-hidden bg-[#1d150f] text-[#f3ece0] selection:bg-[#d9a84e]/30 selection:text-[#fff8eb]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 20%, rgba(74, 52, 33, 0.35) 0%, rgba(29, 21, 15, 0.98) 72%), linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 48px 48px, 48px 48px',
      }}
    >
      <header className="sticky top-0 z-40 border-b border-[#e5c99b]/10 bg-[#1a120d]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-5 px-6 py-4">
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

          <span className="hidden text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9e8e79] sm:block">
            Tài liệu công khai · {documentNumber}
          </span>

          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-sm border border-[#e5c99b]/25 bg-[#261c14]/70 px-3.5 py-2 text-xs font-medium text-[#e9dfd0] transition hover:border-[#dfb04f]/60 hover:text-[#fff8eb]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Về trang chủ</span>
            <span className="sm:hidden">Quay lại</span>
          </Link>
        </div>
      </header>

      <section className="border-b border-[#e5c99b]/10 px-6 py-14 sm:py-18">
        <div className="mx-auto max-w-6xl">
          <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#dfb04f]">
            <span className="h-2 w-2 rounded-full bg-[#d94b3d]" />
            Hồ sơ điều tra / Tài liệu {documentNumber}
          </p>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
            <h1
              className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-[#f6efe2] sm:text-5xl"
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              {title}
            </h1>
            <div className="max-w-xl border-l-2 border-[#dfb04f]/60 pl-5 sm:pl-6">
              <p className="text-sm leading-relaxed text-[#bcae99] sm:text-base">
                {introduction}
              </p>
              <p className="mt-4 text-[11px] uppercase tracking-[0.16em] text-[#8e7d67]">
                Cập nhật lần cuối · {updatedAt}
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto grid max-w-6xl gap-10 px-6 py-12 sm:py-16 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14">
        <aside className="hidden lg:block">
          <nav
            className="sticky top-24 border-l border-[#e5c99b]/15 pl-4"
            aria-label="Mục lục"
          >
            <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8e7d67]">
              Mục lục
            </p>
            <ol className="space-y-3">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="block text-xs leading-relaxed text-[#bcae99] transition hover:text-[#dfb04f]"
                  >
                    <span className="mr-2 font-semibold text-[#dfb04f]/80">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <div className="space-y-8">
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 rounded-sm border border-[#e5c99b]/15 bg-[#231a13]/85 p-6 sm:p-8"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#dfb04f]">
                Mục {String(index + 1).padStart(2, '0')}
              </p>
              <h2
                className="mt-2 text-xl font-bold text-[#f6efe2] sm:text-2xl"
                style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
              >
                {section.title}
              </h2>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#c7baa6]">
                {section.content}
              </div>
            </section>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e5c99b]/15 pt-8">
            <Link
              href={relatedDocument.href}
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#dfb04f] transition hover:text-[#f0c76e]"
            >
              <span>{relatedDocument.label}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <Link
              href="/home"
              className="inline-flex items-center gap-2 rounded-sm bg-[#dfb04f] px-5 py-2.5 text-xs font-semibold text-[#1e150e] transition hover:bg-[#e8bd63]"
            >
              Mở kho hồ sơ vụ án
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
