import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
}

export function GlassCard({ children, className = '' }: GlassCardProps) {
  return (
    <div
      className={`rounded-2xl border border-slate-500/40 bg-slate-900/75 backdrop-blur-md shadow-2xl ${className}`}
    >
      {children}
    </div>
  );
}
