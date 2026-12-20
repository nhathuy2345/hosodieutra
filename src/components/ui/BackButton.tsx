import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  href?: string;
  label?: string;
}

export function BackButton({
  href = '/',
  label = 'Quay lại',
}: BackButtonProps) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-lg border border-slate-500/40 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-200 backdrop-blur-md transition hover:border-amber-400/60 hover:bg-slate-800 hover:text-amber-300"
    >
      <ArrowLeft className="h-4 w-4" />
      <span>{label}</span>
    </Link>
  );
}
