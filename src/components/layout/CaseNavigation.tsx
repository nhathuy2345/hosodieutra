'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import {
  Clock3,
  FileSearch,
  FlaskConical,
  Map,
  Network,
  Search,
} from 'lucide-react';
import { AudioToggle, useAmbientAudio } from '@/components/audio/AmbientAudio';
import { BackButton } from '@/components/ui/BackButton';

interface CaseNavigationProps {
  caseId: string;
}

export function CaseNavigation({ caseId }: CaseNavigationProps) {
  const { playSoundEffect } = useAmbientAudio();
  const pathname = usePathname();
  const activeTabRef = useRef<HTMLAnchorElement>(null);
  const tabs = [
    { label: 'Bản đồ', href: `/case/${caseId}/map`, icon: Map },
    { label: 'Hiện trường', href: `/case/${caseId}/scene`, icon: Search },
    { label: 'Pháp y', href: `/case/${caseId}/lab`, icon: FlaskConical },
    { label: 'Bảng manh mối', href: `/case/${caseId}/board`, icon: Network },
    { label: 'Thẩm vấn', href: `/case/${caseId}/interrogate`, icon: FileSearch },
    { label: 'Tái hiện', href: `/case/${caseId}/timeline`, icon: Clock3 },
  ];

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 shadow-lg shadow-black/20 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-3 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-3">
          <BackButton href="/home" label="Trang chủ" />
          <div className="flex items-center gap-2">
            <AudioToggle />
            <div className="rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-[10px] font-black uppercase tracking-[0.16em] text-amber-200 sm:text-xs">
              Hồ sơ {caseId}
            </div>
          </div>
        </div>

        <nav
          aria-label={`Điều hướng vụ án ${caseId}`}
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = pathname === tab.href;

            return (
              <Link
                key={tab.href}
                href={tab.href}
                ref={isActive ? activeTabRef : undefined}
                onClick={() => playSoundEffect('click')}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  isActive
                    ? 'border-amber-400/50 bg-amber-400/10 text-amber-200 shadow-[inset_0_0_18px_rgba(245,158,11,0.08)]'
                    : 'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-900 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
