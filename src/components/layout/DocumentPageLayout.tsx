import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Fingerprint } from 'lucide-react';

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
    <div className="min-h-dvh overflow-x-hidden bg-[#080b0f] text-[#eee9df]">
      <header className="relative z-10 border-b border-white/10 bg-[#080b0f]/85">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-5 px-4 sm:px-7 lg:px-10">
          <Link href="/" className="flex items-center gap-3">
            <Fingerprint className="h-6 w-6 text-amber-300" strokeWidth={1.5} />
            <span className="text-sm font-bold tracking-[0.08em] text-[#f4ecda] sm:text-base">
              HỒ SƠ ĐIỀU TRA
            </span>
          </Link>
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500 sm:block">
            Tài liệu công khai · {documentNumber}
          </span>
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-amber-200 transition hover:text-white sm:text-xs"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Về trang giới thiệu</span>
            <span className="sm:hidden">Quay lại</span>
          </Link>
        </div>
      </header>

      <section className="relative isolate overflow-hidden border-b border-white/10">
        <img
          src="/images/home-bg.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-10 h-full w-full object-cover object-center opacity-[0.16]"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#080b0f] via-[#080b0f]/95 to-[#080b0f]/80" />
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-7 sm:py-16 lg:px-10 lg:py-20">
          <p className="flex items-center gap-3 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200 sm:text-xs">
            <span className="h-px w-8 bg-[#a54439]" />
            Hồ sơ điều tra / Tài liệu {documentNumber}
          </p>
          <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
            <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-[#f4ecda] sm:text-5xl lg:text-6xl">
              {title}
            </h1>
            <div className="max-w-xl border-l border-amber-300/40 pl-5 sm:pl-6">
              <p className="text-sm leading-7 text-slate-300 sm:text-base">{introduction}</p>
              <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.14em] text-slate-500">
                Cập nhật lần cuối · {updatedAt}
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-7 sm:py-14 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16 lg:px-10">
        <aside className="hidden lg:block">
          <nav className="sticky top-8 border-l border-white/10 pl-4" aria-label="Mục lục">
            <p className="mb-5 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Mục lục
            </p>
            <ol className="space-y-4">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="group flex gap-3 text-xs leading-5 text-slate-400 transition hover:text-amber-100"
                  >
                    <span className="font-mono text-[9px] text-[#c05a49]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <article className="min-w-0 border-t border-white/10">
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              className="grid gap-4 border-b border-white/10 py-7 sm:grid-cols-[48px_minmax(0,1fr)] sm:gap-6 sm:py-9"
            >
              <p className="font-mono text-xs font-bold tracking-[0.12em] text-[#c05a49]">
                {String(index + 1).padStart(2, '0')}
              </p>
              <div>
                <h2 className="text-lg font-bold leading-snug text-[#f4ecda] sm:text-xl">
                  {section.title}
                </h2>
                <div className="mt-4 space-y-4 text-sm leading-7 text-slate-300 sm:text-base">
                  {section.content}
                </div>
              </div>
            </section>
          ))}
        </article>
      </main>

      <footer className="border-t border-white/10 bg-[#080b0f]">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-10">
          <Link
            href="/"
            className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400 transition hover:text-white"
          >
            Về trang giới thiệu trò chơi
          </Link>
          <Link
            href={relatedDocument.href}
            className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200 transition hover:text-white"
          >
            {relatedDocument.label}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
