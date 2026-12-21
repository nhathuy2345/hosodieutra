import Link from 'next/link';
import { BackButton } from '@/components/ui/BackButton';

interface CaseLayoutProps {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}

export default async function CaseLayout({ children, params }: CaseLayoutProps) {
  const { id } = await params;

  const tabs = [
    { label: 'Bản đồ', href: `/case/${id}/map` },
    { label: 'Hiện trường', href: `/case/${id}/scene` },
    { label: 'Pháp y', href: `/case/${id}/lab` },
    { label: 'Bảng manh mối', href: `/case/${id}/board` },
    { label: 'Thẩm vấn', href: `/case/${id}/interrogate` },
    { label: 'Tái hiện', href: `/case/${id}/timeline` },
  ];

  return (
    <div className="min-h-screen bg-[#0b111a] text-slate-100">
      <nav className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BackButton href="/home" label="Trang chủ" />
            <span className="rounded bg-amber-500/20 px-2 py-1 text-xs font-bold tracking-wider text-amber-400">
              VỤ ÁN: {id}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-400/60 hover:text-amber-300"
              >
                {tab.label}
              </Link>
            ))}
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-7xl p-4 md:p-6">{children}</div>
    </div>
  );
}
