'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  Network,
  Pencil,
  Plus,
  Search,
  Save,
  Sparkles,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ClueItem, ClueLinkItem, LocationItem } from '@/lib/types';
import { GlassCard } from '@/components/ui/GlassCard';

interface TimelineEventRow {
  id: string;
  time_label: string;
  title: string;
  correct_order: number;
}

interface SuspectRow {
  id: string;
  name: string;
  role?: string | null;
  motive?: string | null;
  alibi?: string | null;
  avatar_url?: string | null;
}

export default function AdminCaseDetailPage() {
  const params = useParams<{ id: string }>();
  const caseId = params?.id || 'VA-001';

  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [clues, setClues] = useState<ClueItem[]>([]);
  const [suspects, setSuspects] = useState<SuspectRow[]>([]);
  const [links, setLinks] = useState<ClueLinkItem[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEventRow[]>([]);
  const [timelineLoadError, setTimelineLoadError] = useState('');
  const [briefingSummary, setBriefingSummary] = useState('');
  const [briefingGuide, setBriefingGuide] = useState('');
  const [caseTitle, setCaseTitle] = useState('');
  const [caseDifficulty, setCaseDifficulty] = useState(3);
  const [difficultyReason, setDifficultyReason] = useState('');
  const [difficultyError, setDifficultyError] = useState('');
  const [assessingDifficulty, setAssessingDifficulty] = useState(false);
  const [briefingError, setBriefingError] = useState('');
  const [briefingSaved, setBriefingSaved] = useState('');
  const [savingBriefing, setSavingBriefing] = useState(false);

  // Form thêm địa điểm
  const [locForm, setLocForm] = useState({
    id: '',
    name: '',
    description: '',
    map_x: 50,
    map_y: 50,
    energy_cost: 10,
    scene_bg_url: '/images/scenes/kho-so-4.jpg',
  });

  // Form thêm manh mối
  const [clueForm, setClueForm] = useState({
    id: '',
    location_id: '',
    name: '',
    description: '',
    image_url: '',
    hotspot_x: 50,
    hotspot_y: 50,
    requires_uv: false,
  });

  // State sửa nhanh ảnh & mô tả cho manh mối đã có
  const [editingClueId, setEditingClueId] = useState<string | null>(null);
  const [editClueUrl, setEditClueUrl] = useState('');
  const [editClueDesc, setEditClueDesc] = useState('');

  // Form thêm nghi phạm
  const [suspectForm, setSuspectForm] = useState({
    id: '',
    name: '',
    role: '',
    motive: '',
    alibi: '',
    avatar_url: '',
  });

  // Form thêm dây đỏ (clue_links)
  const [linkForm, setLinkForm] = useState({
    from_clue_id: '',
    to_clue_id: '',
    link_label: '',
  });

  // Form thêm sự kiện trục thời gian (timeline_events)
  const [eventForm, setEventForm] = useState({
    time_label: '',
    title: '',
    correct_order: 0,
  });

  const loadData = async () => {
    const [
      { data: caseData, error: caseError },
      { data: locs },
      { data: cls },
      { data: sps },
      { data: lnks },
      { data: evs, error: timelineError },
    ] = await Promise.all([
      supabase.from('cases').select('*').eq('id', caseId).maybeSingle(),
      supabase.from('locations').select('*').eq('case_id', caseId),
      supabase.from('clues').select('*').eq('case_id', caseId),
      supabase.from('suspects').select('*').eq('case_id', caseId),
      supabase.from('clue_links').select('*').eq('case_id', caseId),
      supabase
        .from('timeline_events')
        .select('*')
        .eq('case_id', caseId)
        .order('correct_order', { ascending: true }),
    ]);
    if (caseError) {
      setBriefingError(`Lỗi tải hồ sơ vụ án: ${caseError.message}`);
    } else if (caseData) {
      setCaseTitle(caseData.title || caseId);
      setCaseDifficulty(Number(caseData.difficulty) || 3);
      setDifficultyReason(caseData.difficulty_reason || '');
      setBriefingSummary(caseData.briefing_summary || '');
      setBriefingGuide(caseData.briefing_guide || '');
      setBriefingError('');
    }
    if (locs) setLocations(locs);
    if (cls) setClues(cls);
    if (sps) setSuspects(sps);
    if (lnks) setLinks(lnks);
    if (timelineError) {
      setTimelineEvents([]);
      setTimelineLoadError(`Không tải được timeline từ Supabase: ${timelineError.message}`);
    } else {
      setTimelineEvents(evs || []);
      setTimelineLoadError('');
    }
  };

  useEffect(() => {
    loadData();
  }, [caseId]);

  const handleSaveBriefing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBriefing(true);
    setBriefingError('');
    setBriefingSaved('');

    const { error } = await supabase
      .from('cases')
      .update({
        briefing_summary: briefingSummary.trim() || null,
        briefing_guide: briefingGuide.trim() || null,
      })
      .eq('id', caseId);

    setSavingBriefing(false);
    if (error) {
      setBriefingError(
        `Không lưu được hồ sơ: ${error.message}. Hãy đảm bảo migration thêm các trường briefing_summary và briefing_guide đã được áp dụng trong Supabase.`
      );
      return;
    }
    setBriefingSaved('Đã lưu nội dung hồ sơ nhập môn lên Supabase.');
  };

  const handleAssessDifficulty = async () => {
    setAssessingDifficulty(true);
    setDifficultyError('');

    try {
      const response = await fetch('/api/admin/assess-difficulty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseData: {
            id: caseId,
            title: caseTitle || caseId,
            summary: briefingSummary,
            guide: briefingGuide,
            locations: locations.map(({ name, description }) => ({ name, description })),
            clues: clues.map(
              ({
                id,
                location_id,
                name,
                description,
                requires_uv,
                forensic_match_target,
                forensic_match_percent,
              }) => ({
                id,
                location_id,
                name,
                description,
                requires_uv,
                forensic_match_target,
                forensic_match_percent,
              })
            ),
            suspects: suspects.map(({ name, role, motive, alibi }) => ({
              name,
              role,
              motive,
              alibi,
            })),
            clueLinks: links.map(
              ({ from_clue_id, to_clue_id, link_label }) => ({
                from_clue_id,
                to_clue_id,
                link_label,
              })
            ),
            timeline: timelineEvents.map(({ time_label, title, correct_order }) => ({
              time_label,
              title,
              correct_order,
            })),
          },
        }),
      });
      const assessment = await response.json();
      if (!response.ok) {
        throw new Error(assessment.error || 'Không thể đánh giá độ khó.');
      }

      const { error } = await supabase
        .from('cases')
        .update({
          difficulty: assessment.difficulty,
          difficulty_reason: assessment.reason,
        })
        .eq('id', caseId);
      if (error) {
        throw new Error(`AI đã đánh giá nhưng không lưu được: ${error.message}`);
      }

      setCaseDifficulty(assessment.difficulty);
      setDifficultyReason(assessment.reason);
    } catch (error) {
      setDifficultyError(
        error instanceof Error ? error.message : 'Lỗi đánh giá độ khó bằng AI.'
      );
    } finally {
      setAssessingDifficulty(false);
    }
  };

  /** Tính tọa độ X, Y (%) khi click trực tiếp lên ảnh */
  const getClickPercent = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    return {
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
    };
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locForm.id.trim() || !locForm.name.trim()) return;
    await supabase.from('locations').insert({
      ...locForm,
      case_id: caseId,
      unlock_clue_id: null,
    });
    setLocForm({
      id: '',
      name: '',
      description: '',
      map_x: 50,
      map_y: 50,
      energy_cost: 10,
      scene_bg_url: '/images/scenes/kho-so-4.jpg',
    });
    loadData();
  };

  const handleDeleteLocation = async (id: string) => {
    await supabase.from('locations').delete().eq('id', id);
    loadData();
  };

  const handleAddClue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clueForm.id.trim() || !clueForm.name.trim()) return;
    const { error } = await supabase.from('clues').insert({
      id: clueForm.id.trim(),
      case_id: caseId,
      location_id: clueForm.location_id || null,
      name: clueForm.name.trim(),
      description: clueForm.description.trim() || null,
      image_url: clueForm.image_url.trim() || null,
      hotspot_x: clueForm.hotspot_x,
      hotspot_y: clueForm.hotspot_y,
      requires_uv: clueForm.requires_uv,
      forensic_match_target: null,
      forensic_match_percent: null,
    });
    if (error) {
      alert(`Lỗi thêm manh mối: ${error.message}`);
      return;
    }
    setClueForm({
      id: '',
      location_id: clueForm.location_id,
      name: '',
      description: '',
      image_url: '',
      hotspot_x: 50,
      hotspot_y: 50,
      requires_uv: false,
    });
    loadData();
  };

  const handleDeleteClue = async (id: string) => {
    await supabase.from('clues').delete().eq('id', id);
    loadData();
  };

  const handleStartEditClue = (clue: any) => {
    setEditingClueId(clue.id);
    setEditClueUrl(clue.image_url || '');
    setEditClueDesc(clue.description || '');
  };

  const handleSaveEditClue = async (id: string) => {
    const { error } = await supabase
      .from('clues')
      .update({
        image_url: editClueUrl.trim() || null,
        description: editClueDesc.trim() || null,
      })
      .eq('id', id);

    if (error) {
      alert(`Lỗi cập nhật manh mối: ${error.message}`);
      return;
    }
    setEditingClueId(null);
    loadData();
  };

  const handleAddSuspect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspectForm.id.trim() || !suspectForm.name.trim()) return;
    const { error } = await supabase.from('suspects').insert({
      id: suspectForm.id.trim(),
      case_id: caseId,
      name: suspectForm.name.trim(),
      role: suspectForm.role.trim() || null,
      motive: suspectForm.motive.trim() || null,
      alibi: suspectForm.alibi.trim() || null,
      avatar_url: suspectForm.avatar_url.trim() || null,
    });
    if (error) {
      const missingField = ['alibi', 'avatar_url'].find((field) =>
        error.message.includes(`'${field}'`)
      );
      alert(
        missingField
          ? `Lỗi thêm nghi phạm: Supabase chưa có cột ${missingField}. Hãy chạy migration 20261221163500_add_suspect_interrogation_fields.sql trong Supabase SQL Editor rồi thử lại.`
          : `Lỗi thêm nghi phạm: ${error.message}`
      );
      return;
    }
    setSuspectForm({
      id: '',
      name: '',
      role: '',
      motive: '',
      alibi: '',
      avatar_url: '',
    });
    loadData();
  };

  const handleDeleteSuspect = async (id: string) => {
    await supabase.from('suspects').delete().eq('id', id);
    loadData();
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !linkForm.from_clue_id ||
      !linkForm.to_clue_id ||
      linkForm.from_clue_id === linkForm.to_clue_id
    ) {
      return;
    }
    await supabase.from('clue_links').insert({
      id: `link-${crypto.randomUUID().slice(0, 8)}`,
      case_id: caseId,
      from_clue_id: linkForm.from_clue_id,
      to_clue_id: linkForm.to_clue_id,
      link_label: linkForm.link_label.trim() || 'Có mối liên hệ',
    });
    setLinkForm({ from_clue_id: '', to_clue_id: '', link_label: '' });
    loadData();
  };

  const handleDeleteLink = async (id: string) => {
    await supabase.from('clue_links').delete().eq('id', id);
    loadData();
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.time_label.trim() || !eventForm.title.trim()) return;
    await supabase.from('timeline_events').insert({
      id: `ev-${crypto.randomUUID().slice(0, 8)}`,
      case_id: caseId,
      time_label: eventForm.time_label.trim(),
      title: eventForm.title.trim(),
      correct_order: Number(eventForm.correct_order),
    });
    setEventForm({
      time_label: '',
      title: '',
      correct_order: timelineEvents.length + 1,
    });
    loadData();
  };

  const handleDeleteEvent = async (id: string) => {
    await supabase.from('timeline_events').delete().eq('id', id);
    loadData();
  };

  const selectedClueLocation = locations.find(
    (l) => l.id === clueForm.location_id
  );
  const cluePreviewBg =
    selectedClueLocation?.scene_bg_url || '/images/scenes/kho-so-4.jpg';

  const linkableNodes = [
    ...clues.map((c) => ({ id: c.id, label: `[Vật chứng] ${c.name}` })),
    ...suspects.map((s) => ({ id: s.id, label: `[Nghi phạm] ${s.name}` })),
  ];

  return (
    <div className="min-h-screen bg-[#0b111a] p-6 text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href="/admin"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Admin CMS
            </Link>
            <h1 className="text-2xl font-black uppercase text-white">
              Quản lý nội dung vụ án • {caseId}
            </h1>
          </div>
          <Link
            href={`/case/${caseId}/map`}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
          >
            Chơi thử vụ án
          </Link>
        </div>

        <GlassCard className="space-y-4 border-amber-500/30 p-5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-black uppercase text-amber-300">
                Hồ sơ nhập môn trên trang Home
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                Nội dung này hiển thị trong nút “Đọc hồ sơ & cách phá án” của vụ án {caseId}.
                Để trống phần tóm lược sẽ dùng nội dung dự phòng.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveBriefing} className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-200">Tóm lược vụ án</span>
              <textarea
                rows={4}
                value={briefingSummary}
                onChange={(e) => setBriefingSummary(e.target.value)}
                placeholder="Bối cảnh, nạn nhân, tình huống mở đầu và câu hỏi điều tra — tránh tiết lộ lời giải."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-200">Ghi chú / hướng dẫn riêng cho vụ án</span>
              <textarea
                rows={3}
                value={briefingGuide}
                onChange={(e) => setBriefingGuide(e.target.value)}
                placeholder="Gợi ý người chơi cần chú ý điều gì hoặc cách tiếp cận hồ sơ này."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </label>

            {briefingError && (
              <p role="alert" className="text-xs font-semibold text-rose-300">
                {briefingError}
              </p>
            )}
            {briefingSaved && (
              <p role="status" className="text-xs font-semibold text-emerald-300">
                {briefingSaved}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingBriefing}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-400 disabled:cursor-wait disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingBriefing ? 'Đang lưu...' : 'Lưu hồ sơ nhập môn'}
              </button>
            </div>
          </form>
        </GlassCard>

        <GlassCard className="space-y-4 border-violet-500/30 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-black uppercase text-violet-300">
                <Sparkles className="h-4 w-4" />
                AI đánh giá độ khó
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                AI xem tổng thể địa điểm, manh mối, nghi phạm, liên kết và timeline; kết quả sẽ cập nhật lên hồ sơ vụ án.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAssessDifficulty}
              disabled={assessingDifficulty}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-violet-500 px-4 py-2.5 text-xs font-black uppercase text-white transition hover:bg-violet-400 disabled:cursor-wait disabled:opacity-60"
            >
              {assessingDifficulty ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {assessingDifficulty ? 'Đang đánh giá...' : 'Đánh giá lại'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
            <div className="flex items-center gap-1" aria-label={`Độ khó ${caseDifficulty} trên 5`}>
              {Array.from({ length: 5 }, (_, index) => (
                <Star
                  key={index}
                  className={`h-5 w-5 ${
                    index < caseDifficulty
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs font-black text-white">
              {caseDifficulty}/5 • {['Rất dễ', 'Dễ', 'Trung bình', 'Khó', 'Rất khó'][caseDifficulty - 1]}
            </span>
            {difficultyReason && (
              <p className="w-full text-xs leading-relaxed text-slate-300">
                {difficultyReason}
              </p>
            )}
          </div>

          {difficultyError && (
            <p role="alert" className="text-xs font-semibold text-rose-300">
              {difficultyError}
            </p>
          )}
        </GlassCard>

        {/* PHẦN 1: ĐỊA ĐIỂM + CHỌN TỌA ĐỘ TRÊN BẢN ĐỒ */}
        <GlassCard className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase text-amber-300">
              <MapPin className="h-4 w-4" /> Địa điểm / Hiện trường ({locations.length})
            </h2>
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <Crosshair className="h-3.5 w-3.5 text-amber-400" />
              Click lên ảnh bản đồ để lấy tọa độ ({locForm.map_x}%, {locForm.map_y}%)
            </span>
          </div>

          <div
            onClick={(e) => {
              const { x, y } = getClickPercent(e);
              setLocForm((prev) => ({ ...prev, map_x: x, map_y: y }));
            }}
            className="relative h-64 w-full cursor-crosshair overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
          >
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: "url('/images/city-map.jpg')" }}
            />
            <div className="absolute inset-0 bg-slate-950/25" />
            <div
              style={{
                left: `${locForm.map_x}%`,
                top: `${locForm.map_y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="pointer-events-none absolute flex items-center gap-1 rounded-full border-2 border-amber-400 bg-slate-950/90 px-2.5 py-1 text-[10px] font-bold text-amber-300 shadow-lg"
            >
              <MapPin className="h-3 w-3" />
              <span>
                {locForm.map_x}%, {locForm.map_y}%
              </span>
            </div>
          </div>

          <form onSubmit={handleAddLocation} className="grid grid-cols-1 gap-3 md:grid-cols-6">
            <input
              placeholder="Mã (vd: loc-bank)"
              value={locForm.id}
              onChange={(e) => setLocForm({ ...locForm, id: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              placeholder="Tên địa điểm"
              value={locForm.name}
              onChange={(e) => setLocForm({ ...locForm, name: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
            />
            <input
              placeholder="URL ảnh nền (/images/scenes/...)"
              value={locForm.scene_bg_url}
              onChange={(e) => setLocForm({ ...locForm, scene_bg_url: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
            />
            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" /> Thêm
            </button>
          </form>

          <div className="space-y-2">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold text-amber-300">{loc.id}</span> —{' '}
                  <span className="font-semibold text-white">{loc.name}</span>{' '}
                  <span className="text-slate-400">
                    ({loc.map_x}%, {loc.map_y}%) • {loc.scene_bg_url}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteLocation(loc.id)}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* PHẦN 2: MANH MỐI + ẢNH RIÊNG + SỬA NHANH */}
        <GlassCard className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase text-amber-300">
              <Search className="h-4 w-4" /> Manh mối hiện trường ({clues.length})
            </h2>
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
              Click lên ảnh hiện trường để lấy tọa độ ({clueForm.hotspot_x}%, {clueForm.hotspot_y}%)
            </span>
          </div>

          <div
            onClick={(e) => {
              const { x, y } = getClickPercent(e);
              setClueForm((prev) => ({ ...prev, hotspot_x: x, hotspot_y: y }));
            }}
            className="relative h-64 w-full cursor-crosshair overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
          >
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url('${cluePreviewBg}')` }}
            />
            <div
              style={{
                left: `${clueForm.hotspot_x}%`,
                top: `${clueForm.hotspot_y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="pointer-events-none absolute flex items-center gap-1 rounded-full border-2 border-cyan-400 bg-slate-950/90 px-2.5 py-1 text-[10px] font-bold text-cyan-300 shadow-lg"
            >
              <Crosshair className="h-3 w-3" />
              <span>
                {clueForm.hotspot_x}%, {clueForm.hotspot_y}%
              </span>
            </div>
          </div>

          <form onSubmit={handleAddClue} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <input
                placeholder="Mã (vd: clue_note)"
                value={clueForm.id}
                onChange={(e) => setClueForm({ ...clueForm, id: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="Tên vật chứng"
                value={clueForm.name}
                onChange={(e) => setClueForm({ ...clueForm, name: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <select
                value={clueForm.location_id}
                onChange={(e) => setClueForm({ ...clueForm, location_id: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="">-- Chọn địa điểm --</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="X %"
                value={clueForm.hotspot_x}
                onChange={(e) => setClueForm({ ...clueForm, hotspot_x: Number(e.target.value) })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                type="number"
                placeholder="Y %"
                value={clueForm.hotspot_y}
                onChange={(e) => setClueForm({ ...clueForm, hotspot_y: Number(e.target.value) })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-purple-300">
                <input
                  type="checkbox"
                  checked={clueForm.requires_uv}
                  onChange={(e) =>
                    setClueForm({ ...clueForm, requires_uv: e.target.checked })
                  }
                />
                <span>Cần đèn UV</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <input
                placeholder="Mô tả vật chứng"
                value={clueForm.description}
                onChange={(e) =>
                  setClueForm({ ...clueForm, description: e.target.value })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-3"
              />
              <input
                placeholder="URL ảnh thẻ Polaroid (/images/clues/...)"
                value={clueForm.image_url}
                onChange={(e) =>
                  setClueForm({ ...clueForm, image_url: e.target.value })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
              >
                <Plus className="h-4 w-4" /> Thêm
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {clues.map((clue: any) => {
              const isEditing = editingClueId === clue.id;
              return (
                <div
                  key={clue.id}
                  className="flex flex-col gap-2 rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {clue.image_url && (
                        <img
                          src={clue.image_url}
                          alt={clue.name}
                          className="h-9 w-9 rounded object-cover"
                        />
                      )}
                      <div>
                        <span className="font-bold text-amber-300">{clue.id}</span> —{' '}
                        <span className="font-semibold text-white">{clue.name}</span>{' '}
                        <span className="text-slate-400">
                          (Vị trí: {clue.hotspot_x}%, {clue.hotspot_y}%)
                          {clue.requires_uv ? ' • UV' : ''}
                        </span>
                        {!isEditing && clue.description && (
                          <div className="text-[11px] text-slate-400">
                            {clue.description}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isEditing ? (
                        <button
                          type="button"
                          onClick={() => handleStartEditClue(clue)}
                          title="Sửa ảnh & mô tả"
                          className="rounded p-1 text-amber-400 hover:bg-slate-800 hover:text-amber-300"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSaveEditClue(clue.id)}
                            title="Lưu"
                            className="rounded p-1 text-emerald-400 hover:bg-slate-800"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClueId(null)}
                            title="Hủy"
                            className="rounded p-1 text-slate-400 hover:bg-slate-800"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteClue(clue.id)}
                        className="rounded p-1 text-rose-400 hover:bg-slate-800 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="grid grid-cols-1 gap-2 border-t border-slate-800 pt-2 md:grid-cols-2">
                      <input
                        placeholder="URL ảnh thẻ Polaroid (https://... hoặc /images/clues/...)"
                        value={editClueUrl}
                        onChange={(e) => setEditClueUrl(e.target.value)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                      <input
                        placeholder="Mô tả vật chứng"
                        value={editClueDesc}
                        onChange={(e) => setEditClueDesc(e.target.value)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* PHẦN 3: NGHI PHẠM (SUSPECTS) */}
        <GlassCard className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase text-cyan-300">
            <User className="h-4 w-4" /> Nghi phạm ({suspects.length})
          </h2>

          <form onSubmit={handleAddSuspect} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <input
                placeholder="Mã (vd: suspect_a)"
                value={suspectForm.id}
                onChange={(e) => setSuspectForm({ ...suspectForm, id: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="Tên nghi phạm"
                value={suspectForm.name}
                onChange={(e) => setSuspectForm({ ...suspectForm, name: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="Vai trò"
                value={suspectForm.role}
                onChange={(e) => setSuspectForm({ ...suspectForm, role: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="Động cơ"
                value={suspectForm.motive}
                onChange={(e) => setSuspectForm({ ...suspectForm, motive: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="URL ảnh đại diện"
                value={suspectForm.avatar_url}
                onChange={(e) =>
                  setSuspectForm({ ...suspectForm, avatar_url: e.target.value })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-1 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-cyan-400"
              >
                <Plus className="h-4 w-4" /> Thêm
              </button>
            </div>
            <input
              placeholder="Lời khai ngoại phạm ban đầu (alibi)"
              value={suspectForm.alibi}
              onChange={(e) => setSuspectForm({ ...suspectForm, alibi: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />
          </form>

          <div className="space-y-2">
            {suspects.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-3">
                  {s.avatar_url && (
                    <img
                      src={s.avatar_url}
                      alt={s.name}
                      className="h-9 w-9 rounded object-cover"
                    />
                  )}
                  <div>
                    <span className="font-bold text-cyan-300">{s.id}</span> —{' '}
                    <span className="font-semibold text-white">{s.name}</span>{' '}
                    <span className="text-slate-400">
                      {s.role ? `• ${s.role}` : ''}{' '}
                      {s.motive ? `• Động cơ: ${s.motive}` : ''}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSuspect(s.id)}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* PHẦN 4: LIÊN KẾT DÂY ĐỎ (CLUE LINKS) */}
        <GlassCard className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase text-rose-400">
            <Network className="h-4 w-4" /> Liên kết Dây đỏ ({links.length})
          </h2>

          <form onSubmit={handleAddLink} className="grid grid-cols-1 gap-3 md:grid-cols-6">
            <select
              value={linkForm.from_clue_id}
              onChange={(e) => setLinkForm({ ...linkForm, from_clue_id: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
            >
              <option value="">-- Thẻ thứ 1 (Manh mối / Nghi phạm) --</option>
              {linkableNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label} ({n.id})
                </option>
              ))}
            </select>

            <select
              value={linkForm.to_clue_id}
              onChange={(e) => setLinkForm({ ...linkForm, to_clue_id: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
            >
              <option value="">-- Thẻ thứ 2 (Manh mối / Nghi phạm) --</option>
              {linkableNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label} ({n.id})
                </option>
              ))}
            </select>

            <input
              placeholder="Nhãn kết nối (vd: Trùng vân tay)"
              value={linkForm.link_label}
              onChange={(e) => setLinkForm({ ...linkForm, link_label: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded-lg bg-rose-500 px-3 py-2 text-xs font-black uppercase text-white hover:bg-rose-400"
            >
              <Plus className="h-4 w-4" /> Thêm
            </button>
          </form>

          <div className="space-y-2">
            {links.map((lnk) => (
              <div
                key={lnk.id}
                className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-amber-300">{lnk.from_clue_id}</span>
                  <span className="text-rose-400">↔</span>
                  <span className="font-bold text-amber-300">{lnk.to_clue_id}</span>
                  <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                    {lnk.link_label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteLink(lnk.id)}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* PHẦN 5: TRỤC THỜI GIAN (TIMELINE EVENTS) */}
        <GlassCard className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase text-emerald-400">
            <Clock className="h-4 w-4" /> Sự kiện Trục thời gian (
            {timelineLoadError ? 'lỗi tải' : timelineEvents.length})
          </h2>
          {timelineLoadError && (
            <p role="alert" className="text-xs font-semibold text-rose-300">
              {timelineLoadError}
            </p>
          )}

          <form onSubmit={handleAddEvent} className="grid grid-cols-1 gap-3 md:grid-cols-6">
            <input
              placeholder="Giờ (vd: 22:45)"
              value={eventForm.time_label}
              onChange={(e) => setEventForm({ ...eventForm, time_label: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              placeholder="Nội dung sự kiện"
              value={eventForm.title}
              onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-3"
            />
            <input
              type="number"
              placeholder="Thứ tự đúng (0,1,2...)"
              value={eventForm.correct_order}
              onChange={(e) =>
                setEventForm({ ...eventForm, correct_order: Number(e.target.value) })
              }
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" /> Thêm
            </button>
          </form>

          <div className="space-y-2">
            {timelineEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-bold text-amber-300">
                    #{ev.correct_order}
                  </span>
                  <span className="font-bold text-emerald-300">{ev.time_label}</span>
                  <span className="text-slate-200">{ev.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteEvent(ev.id)}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
