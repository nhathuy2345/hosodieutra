'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { GlassCard } from '@/components/ui/GlassCard';

interface ParsedCaseData {
  case: {
    id: string;
    title: string;
    subtitle: string;
    difficulty: number;
    chapters: number;
    cover_image_url: string;
  };
  locations: {
    id: string;
    name: string;
    description: string;
    map_x: number;
    map_y: number;
    energy_cost: number;
    scene_bg_url: string;
  }[];
  clues: {
    id: string;
    location_id: string;
    name: string;
    description: string;
    hotspot_x: number;
    hotspot_y: number;
    requires_uv: boolean;
    forensic_match_target: string | null;
    forensic_match_percent: number | null;
  }[];
  clue_links: {
    from_clue_id: string;
    to_clue_id: string;
    link_label: string;
  }[];
  timeline_events: {
    time_label: string;
    title: string;
    correct_order: number;
  }[];
}

export default function AdminAiImportPage() {
  const router = useRouter();
  const [customCaseId, setCustomCaseId] = useState('VA-002');
  const [storyText, setStoryText] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [parsed, setParsed] = useState<ParsedCaseData | null>(null);

  const handleAnalyze = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/parse-case', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyText, customCaseId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể phân tích vụ án.');
        setLoading(false);
        return;
      }
      setParsed(data.parsed);
    } catch {
      setError('Lỗi kết nối tới server.');
    }
    setLoading(false);
  };

  const handleSaveToSupabase = async () => {
    if (!parsed) return;
    setSaving(true);
    setError('');

    try {
      const caseId = parsed.case.id.trim();

      // 1. Lưu vụ án (cases)
      const { error: caseErr } = await supabase.from('cases').upsert(
        {
          ...parsed.case,
          id: caseId,
          status: 'PUBLISHED',
          play_count: 0,
        },
        { onConflict: 'id' }
      );
      if (caseErr) throw caseErr;

      // 2. Lưu địa điểm (locations)
      if (parsed.locations?.length > 0) {
        const locs = parsed.locations.map((l) => ({
          ...l,
          id: `${caseId}_${l.id}`,
          case_id: caseId,
          unlock_clue_id: null,
        }));
        await supabase.from('locations').upsert(locs, { onConflict: 'id' });
      }

      // 3. Lưu manh mối (clues)
      if (parsed.clues?.length > 0) {
        const cls = parsed.clues.map((c) => ({
          ...c,
          id: `${caseId}_${c.id}`,
          case_id: caseId,
          location_id: c.location_id ? `${caseId}_${c.location_id}` : null,
        }));
        await supabase.from('clues').upsert(cls, { onConflict: 'id' });
      }

      // 4. Lưu liên kết dây đỏ (clue_links)
      if (parsed.clue_links?.length > 0) {
        const lnks = parsed.clue_links.map((ln, idx) => ({
          id: `link-${caseId}-${idx + 1}`,
          case_id: caseId,
          from_clue_id: `${caseId}_${ln.from_clue_id}`,
          to_clue_id: `${caseId}_${ln.to_clue_id}`,
          link_label: ln.link_label || 'Có mối liên hệ',
        }));
        await supabase.from('clue_links').upsert(lnks, { onConflict: 'id' });
      }

      // 5. Lưu trục thời gian (timeline_events)
      if (parsed.timeline_events?.length > 0) {
        const evs = parsed.timeline_events.map((ev, idx) => ({
          id: `ev-${caseId}-${idx + 1}`,
          case_id: caseId,
          time_label: ev.time_label,
          title: ev.title,
          correct_order: ev.correct_order,
        }));
        await supabase.from('timeline_events').upsert(evs, { onConflict: 'id' });
      }

      router.push(`/admin/cases/${caseId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi lưu vào Supabase.');
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b111a] p-6 text-slate-100">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <Link
            href="/admin"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Admin CMS
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-black uppercase text-white">
            <Sparkles className="h-6 w-6 text-amber-400" />
            <span>Tạo vụ án tự động bằng AI</span>
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Dán cốt truyện vụ án dài → AI tự bóc tách thành Địa điểm, Manh mối, Dây đỏ & Timeline → Bạn chỉ cần dán Link ảnh (https://...) rồi lưu.
          </p>
        </div>

        {/* KHUNG NHẬP VỤ ÁN DÀI */}
        <GlassCard className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-300">
                Mã vụ án mới
              </label>
              <input
                value={customCaseId}
                onChange={(e) => setCustomCaseId(e.target.value)}
                placeholder="VD: VA-002"
                className="w-40 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-amber-300"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">
              Dán toàn bộ nội dung vụ án dài vào đây
            </label>
            <textarea
              rows={10}
              value={storyText}
              onChange={(e) => setStoryText(e.target.value)}
              placeholder="Ví dụ: Đêm 14/11 tại Biệt thự đồi thông, nạn nhân Nguyễn Văn A..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-4 text-xs leading-relaxed text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading || !storyText.trim()}
            onClick={handleAnalyze}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-6 py-3 text-xs font-black uppercase tracking-wider text-slate-950 hover:brightness-110 disabled:opacity-40"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Đang đọc & phân tích...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> Phân tích vụ án bằng AI
              </>
            )}
          </button>
        </GlassCard>

        {/* XEM TRƯỚC & THAY LINK ẢNH TRƯỚC KHI LƯU */}
        {parsed && (
          <GlassCard className="space-y-6 p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="flex items-center gap-2 text-sm font-black uppercase text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Kết quả AI bóc tách — Thay link ảnh trước khi lưu
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveToSupabase}
                className="flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {saving ? 'Đang lưu...' : 'Lưu toàn bộ vào Supabase'}
              </button>
            </div>

            {/* 1. Ảnh bìa vụ án */}
            <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-950/60 p-4 text-xs">
              <div className="font-black text-amber-300">
                Vụ án: {parsed.case.id} — {parsed.case.title}
              </div>
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
                  <img
                    src={parsed.case.cover_image_url}
                    alt="Cover preview"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex-1">
                  <label className="mb-1 flex items-center gap-1 font-bold text-slate-300">
                    <ImageIcon className="h-3.5 w-3.5 text-amber-400" />
                    Link ảnh bìa vụ án (URL)
                  </label>
                  <input
                    value={parsed.case.cover_image_url}
                    onChange={(e) =>
                      setParsed({
                        ...parsed,
                        case: { ...parsed.case, cover_image_url: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* 2. Thay link ảnh cho từng địa điểm */}
            <div className="space-y-3">
              <h3 className="text-xs font-black uppercase text-slate-300">
                Địa điểm ({parsed.locations.length}) — Chỉnh link ảnh nền
              </h3>
              {parsed.locations.map((loc, idx) => (
                <div
                  key={loc.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-xs md:flex-row md:items-center"
                >
                  <div className="h-16 w-28 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
                    <img
                      src={loc.scene_bg_url}
                      alt={loc.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="font-bold text-white">{loc.name}</div>
                    <input
                      value={loc.scene_bg_url}
                      onChange={(e) => {
                        const copy = [...parsed.locations];
                        copy[idx] = { ...copy[idx], scene_bg_url: e.target.value };
                        setParsed({ ...parsed, locations: copy });
                      }}
                      placeholder="Dán link ảnh https://..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-amber-200"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* 3. Tóm tắt số lượng */}
            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-3">
                <div className="text-lg font-black text-amber-300">{parsed.clues.length}</div>
                <div className="text-slate-400">Manh mối</div>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-3">
                <div className="text-lg font-black text-rose-400">
                  {parsed.clue_links.length}
                </div>
                <div className="text-slate-400">Dây đỏ</div>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-3">
                <div className="text-lg font-black text-emerald-400">
                  {parsed.timeline_events.length}
                </div>
                <div className="text-slate-400">Sự kiện Timeline</div>
              </div>
            </div>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
