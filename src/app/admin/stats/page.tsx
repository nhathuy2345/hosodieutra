'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Coins,
  FolderOpen,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { GlassCard } from '@/components/ui/GlassCard';

interface CaseStatRow {
  id: string;
  title: string;
  play_count: number;
  status: string;
  started_players: number;
  solved_players: number;
  avg_stress: number;
}

interface PlayerRow {
  id: string;
  display_name?: string;
  stars: number;
  coins: number;
  energy: number;
}

export default function AdminStatsPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [caseStats, setCaseStats] = useState<CaseStatRow[]>([]);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [totals, setTotals] = useState({
    totalCases: 0,
    totalPlays: 0,
    totalSolved: 0,
    totalPlayers: 0,
  });

  useEffect(() => {
    async function loadStats() {
      setLoading(true);
      setLoadError('');

      const [casesResult, progressResult, profilesResult] = await Promise.all([
        supabase.from('cases').select('id, title, status'),
        supabase
          .from('player_progress')
          .select('case_id, stress_level, timeline_done, found_clues'),
        supabase
          .from('player_profiles')
          .select('id, display_name, stars, coins, energy')
          .order('stars', { ascending: false })
          .limit(20),
      ]);

      const queryError =
        casesResult.error || progressResult.error || profilesResult.error;
      if (queryError) {
        setLoadError(`Không tải được thống kê từ Supabase: ${queryError.message}`);
        setLoading(false);
        return;
      }

      const cases = casesResult.data || [];
      const progresses = progressResult.data || [];
      const profiles = profilesResult.data || [];

      const computedCases: CaseStatRow[] = cases.map((c) => {
        const rows = progresses.filter((p) => p.case_id === c.id);
        const solvedCount = rows.filter((p) => p.timeline_done).length;
        const avgStress =
          rows.length > 0
            ? Math.round(
                rows.reduce((sum, p) => sum + (Number(p.stress_level) || 0), 0) /
                  rows.length
              )
            : 0;

        return {
          id: c.id,
          title: c.title,
          play_count: rows.length,
          status: c.status || 'PUBLISHED',
          started_players: rows.length,
          solved_players: solvedCount,
          avg_stress: avgStress,
        };
      });

      setCaseStats(computedCases);
      setPlayers(profiles);
      setTotals({
        totalCases: cases.length,
        totalPlays: progresses.length,
        totalSolved: progresses.filter((p) => p.timeline_done).length,
        totalPlayers: profiles.length,
      });

      setLoading(false);
    }

    loadStats();
  }, []);

  return (
    <div className="min-h-screen bg-[#0b111a] p-6 text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Admin CMS
            </Link>
            <h1 className="flex items-center gap-2 text-2xl font-black uppercase text-white">
              <BarChart3 className="h-6 w-6 text-amber-400" />
              <span>Thống kê hệ thống & Người chơi</span>
            </h1>
          </div>
          <Link
            href="/admin/ai-import"
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
          >
            + Tạo vụ án bằng AI
          </Link>
        </div>

        {loadError && (
          <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-950/30 p-3 text-sm text-rose-200">
            {loadError}
          </p>
        )}

        {/* 4 thẻ tổng quan */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <GlassCard className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Tổng vụ án</span>
              <FolderOpen className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-white">
              {loading ? '...' : totals.totalCases}
            </div>
          </GlassCard>

          <GlassCard className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Tổng lượt chơi</span>
              <BarChart3 className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-cyan-300">
              {loading ? '...' : totals.totalPlays}
            </div>
          </GlassCard>

          <GlassCard className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Lượt phá án thành công</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-emerald-300">
              {loading ? '...' : totals.totalSolved}
            </div>
          </GlassCard>

          <GlassCard className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Thám tử tham gia</span>
              <Users className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-rose-300">
              {loading ? '...' : totals.totalPlayers}
            </div>
          </GlassCard>
        </div>

        {/* Bảng thống kê từng vụ án */}
        <GlassCard className="space-y-4 p-5">
          <h2 className="text-sm font-black uppercase text-amber-300">
            Hiệu suất theo từng vụ án
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400">
                  <th className="py-2.5 pr-4">Mã vụ án</th>
                  <th className="py-2.5 pr-4">Tên vụ án</th>
                  <th className="py-2.5 pr-4">Trạng thái</th>
                  <th className="py-2.5 pr-4 text-right">Lượt chơi</th>
                  <th className="py-2.5 pr-4 text-right">Đã phá án</th>
                  <th className="py-2.5 pr-4 text-right">Tỷ lệ thắng</th>
                  <th className="py-2.5 text-right">Stress TB</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {caseStats.map((c) => {
                  const winRate =
                    c.started_players > 0
                      ? Math.round((c.solved_players / c.started_players) * 100)
                      : 0;
                  return (
                    <tr key={c.id} className="hover:bg-slate-800/40">
                      <td className="py-3 pr-4 font-bold text-amber-300">
                        <Link href={`/admin/cases/${c.id}`} className="hover:underline">
                          {c.id}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 font-semibold text-white">{c.title}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            c.status === 'PUBLISHED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right font-semibold text-cyan-300">
                        {c.play_count}
                      </td>
                      <td className="py-3 pr-4 text-right font-semibold text-emerald-300">
                        {c.solved_players}/{c.started_players}
                      </td>
                      <td className="py-3 pr-4 text-right font-bold text-white">
                        {winRate}%
                      </td>
                      <td className="py-3 text-right text-amber-300">{c.avg_stress}%</td>
                    </tr>
                  );
                })}
                {!loading && caseStats.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Chưa có dữ liệu vụ án nào trên Supabase.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>

        {/* Bảng xếp hạng thám tử */}
        <GlassCard className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase text-emerald-400">
            <Trophy className="h-4 w-4" /> Top Thám tử (Theo số Sao)
          </h2>

          <div className="space-y-2">
            {players.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 font-black text-amber-300">
                    {idx + 1}
                  </span>
                  <span className="font-bold text-white">
                    {p.display_name || p.id}
                  </span>
                </div>
                <div className="flex items-center gap-4 font-bold">
                  <span className="flex items-center gap-1 text-amber-300">
                    <Star className="h-3.5 w-3.5" /> {p.stars}
                  </span>
                  <span className="flex items-center gap-1 text-yellow-300">
                    <Coins className="h-3.5 w-3.5" /> {p.coins.toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
            {!loading && players.length === 0 && (
              <div className="py-4 text-center text-xs text-slate-400">
                Chưa có người chơi nào được ghi nhận.
              </div>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
