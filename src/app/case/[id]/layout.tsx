import { CaseNavigation } from '@/components/layout/CaseNavigation';

interface CaseLayoutProps {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}

export default async function CaseLayout({ children, params }: CaseLayoutProps) {
  const { id } = await params;

  return (
    <div className="investigation-game relative min-h-screen bg-[#080b0f] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.08),_transparent_46%)]"
      />
      <CaseNavigation caseId={id} />
      <main className="relative mx-auto w-full min-w-0 max-w-7xl px-3 py-4 sm:px-5 sm:py-5 lg:px-7 lg:py-7">
        {children}
      </main>
    </div>
  );
}
