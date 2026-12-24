'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Flashlight,
  Sparkles,
  Sun,
  Search,
  ArrowRight,
  MapPin,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  ClueItem,
  getForensicMethodLabel,
  LocationItem,
} from '@/lib/types';
import {
  FlashlightLayer,
  LightMode,
  LightPosition,
} from '@/components/game/FlashlightLayer';
import { GlassCard } from '@/components/ui/GlassCard';
import { useAmbientAudio } from '@/components/audio/AmbientAudio';
import {
  loadProgress,
  saveProgress,
  claimRewardOnce,
} from '@/lib/progress';
import { getClueNumber, getOrderedClues } from '@/lib/game-helpers';

const FALLBACK_LOCATIONS: LocationItem[] = [
  {
    id: 'loc-warehouse',
    case_id: 'VA-001',
    name: 'Kho số 4 - Bến Cảng',
    scene_bg_url: '/images/scenes/kho-so-4.jpg',
  } as LocationItem,
];

const FALLBACK_CLUES: ClueItem[] = [
  {
    id: 'clue_mud_print',
    case_id: 'VA-001',
    location_id: 'loc-warehouse',
    name: 'Vết giày bùn',
    description: 'Kích cỡ 42, mẫu đế giống loại giày bảo hộ tại kho.',
    hotspot_x: 32,
    hotspot_y: 74,
    requires_uv: false,
    forensic_match_target: null,
    forensic_match_percent: null,
    forensic_method: 'chemical',
    forensic_hint: 'Lấy mẫu bùn bám trên đế giày để phân tích thành phần đất.',
  },
  {
    id: 'clue_watch',
    case_id: 'VA-001',
    location_id: 'loc-warehouse',
    name: 'Đồng hồ bỏ túi bị vỡ',
    description: 'Kim đồng hồ dừng lại ở 23:15 — thời điểm xảy ra án mạng.',
    hotspot_x: 52,
    hotspot_y: 78,
    requires_uv: false,
    forensic_match_target: 'Trần Hùng',
    forensic_match_percent: 98.6,
    forensic_method: 'fingerprint',
    forensic_hint: 'Dấu vân tay còn lại trên mặt đồng hồ có thể được đối chiếu.',
  },
  {
    id: 'clue_blood',
    case_id: 'VA-001',
    location_id: 'loc-warehouse',
    name: 'Vết máu khô',
    description: 'Phát hiện dưới ánh sáng Đèn UV cạnh thùng gỗ số 4.',
    hotspot_x: 68,
    hotspot_y: 64,
    requires_uv: true,
    forensic_match_target: 'Lê Minh',
    forensic_match_percent: 99.4,
    forensic_method: 'dna',
    forensic_hint: 'Có thể lấy mẫu sinh học từ vết máu để xét nghiệm ADN.',
  },
  {
    id: 'clue_key',
    case_id: 'VA-001',
    location_id: 'loc-warehouse',
    name: 'Chìa khóa vạn năng',
    description: 'Mở được cửa sau và các khu vực bị khóa trên bản đồ.',
    hotspot_x: 82,
    hotspot_y: 45,
    requires_uv: false,
    forensic_match_target: null,
    forensic_match_percent: null,
    forensic_method: null,
    forensic_hint: null,
  },
];

export default function ScenePage() {
  const { playSoundEffect } = useAmbientAudio();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const caseId = params?.id || 'VA-001';
  const locParam = searchParams.get('loc') || '';

  const [lightMode, setLightMode] = useState<LightMode>('FLASHLIGHT');
  const [lightPosition, setLightPosition] = useState<LightPosition | null>(null);
  const [locations, setLocations] = useState<LocationItem[]>(FALLBACK_LOCATIONS);
  const [activeLocId, setActiveLocId] = useState<string>('loc-warehouse');
  const [allClues, setAllClues] = useState<ClueItem[]>([]);
  const [foundIds, setFoundIds] = useState<string[]>([]);
  const [lastFound, setLastFound] = useState<ClueItem | null>(null);
  const [inspectedClue, setInspectedClue] = useState<ClueItem | null>(null);
  const [sceneCompleted, setSceneCompleted] = useState(false);

  useEffect(() => {
    loadProgress(caseId).then((p) => {
      if (p.found_clues && p.found_clues.length > 0) {
        setFoundIds(p.found_clues);
        localStorage.setItem(`clues_${caseId}`, JSON.stringify(p.found_clues));
      } else {
        const saved = localStorage.getItem(`clues_${caseId}`);
        if (saved) setFoundIds(JSON.parse(saved));
      }
    });

    async function fetchSceneAndClues() {
      const [{ data: locs }, { data: clueData }] = await Promise.all([
        supabase.from('locations').select('*').eq('case_id', caseId),
        supabase.from('clues').select('*').eq('case_id', caseId),
      ]);

      const loadedLocs: LocationItem[] =
        locs && locs.length > 0 ? locs : FALLBACK_LOCATIONS;
      setLocations(loadedLocs);

      const initialLoc =
        loadedLocs.find((l) => l.id === locParam) || loadedLocs[0];
      setActiveLocId(initialLoc.id);

      const loadedClues: ClueItem[] =
        clueData && clueData.length > 0
          ? clueData
          : caseId === 'VA-001'
          ? FALLBACK_CLUES
          : [];
      setAllClues(loadedClues);
    }

    fetchSceneAndClues();
  }, [caseId, locParam]);

  const activeLoc =
    locations.find((l) => l.id === activeLocId) || locations[0];
  const sceneBg = activeLoc?.scene_bg_url || '/images/scenes/kho-so-4.jpg';

  // Lọc vật chứng riêng của hiện trường đang mở
  const currentClues = getOrderedClues(
    allClues.filter(
      (c) => !c.location_id || c.location_id === activeLocId
    )
  );

  // Đếm tiến độ theo từng hiện trường
  const getLocProgress = (locId: string) => {
    const locClues = allClues.filter(
      (c) => !c.location_id || c.location_id === locId
    );
    const done = locClues.filter((c) => foundIds.includes(c.id)).length;
    return { done, total: locClues.length };
  };

  const handleCollect = async (clue: ClueItem) => {
    if (foundIds.includes(clue.id)) {
      setLastFound(clue);
      return;
    }

    const updated = [...foundIds, clue.id];
    setFoundIds(updated);
    setLastFound(clue);
    setInspectedClue(null);
    localStorage.setItem(`clues_${caseId}`, JSON.stringify(updated));

    await saveProgress(caseId, { found_clues: updated });
    await claimRewardOnce(`${caseId}:clue:${clue.id}`);

    // Chỉ chuyển sang Phòng Pháp Y khi nhặt đủ chứng cứ của TẤT CẢ hiện trường
    const allFound =
      allClues.length > 0 && allClues.every((c) => updated.includes(c.id));

    if (allFound) {
      setSceneCompleted(true);
      await saveProgress(caseId, { scene_done: true } as any);
      setTimeout(() => {
        router.push(`/case/${caseId}/lab`);
      }, 1500);
    }
  };

  const totalFoundAll = allClues.filter((c) => foundIds.includes(c.id)).length;
  const isClueIlluminated = (clue: ClueItem) => {
    if (!lightPosition) return false;
    const clueX = (clue.hotspot_x / 100) * lightPosition.width;
    const clueY = (clue.hotspot_y / 100) * lightPosition.height;
    const lightX = (lightPosition.x / 100) * lightPosition.width;
    const lightY = (lightPosition.y / 100) * lightPosition.height;
    const revealRadius = lightMode === 'UV' ? 125 : 140;
    return Math.hypot(clueX - lightX, clueY - lightY) <= revealRadius;
  };

  return (
    <div className="space-y-4">
      {/* Header + Công cụ đèn */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black uppercase tracking-wide text-white">
            {activeLoc?.name || 'Hiện trường vụ án'} • {caseId}
          </h1>
          <p className="text-xs text-slate-400">
            Tổng tiến độ hiện trường: {totalFoundAll}/{allClues.length} vật chứng (Ở chế độ đèn pin/UV, dấu vết chỉ lộ trong vùng sáng. Đèn sáng hiện toàn cảnh.)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {[
            { id: 'NORMAL' as LightMode, label: 'Đèn sáng', icon: Sun },
            { id: 'FLASHLIGHT' as LightMode, label: 'Đèn pin', icon: Flashlight },
            { id: 'UV' as LightMode, label: 'Đèn UV', icon: Sparkles },
          ].map((tool) => {
            const Icon = tool.icon;
            const active = lightMode === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setLightMode(tool.id)}
                className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? tool.id === 'UV'
                      ? 'border-purple-400 bg-purple-500/25 text-purple-200'
                      : 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Thanh chuyển đổi giữa nhiều hiện trường */}
      {locations.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {locations.map((loc) => {
            const { done, total } = getLocProgress(loc.id);
            const isActive = loc.id === activeLocId;
            const isDone = total > 0 && done === total;

            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => setActiveLocId(loc.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  isActive
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : isDone
                    ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/50'
                    : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>{loc.name}</span>
                <span className="rounded bg-slate-950/60 px-1.5 py-0.5 text-[10px]">
                  {done}/{total}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {sceneCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/60 bg-emerald-950/50 px-4 py-3 text-sm font-bold text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5" />
            <span>
              Đã thu thập đủ chứng cứ ở tất cả hiện trường! Đang chuyển sang Phòng Pháp Y...
            </span>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/case/${caseId}/lab`)}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400"
          >
            <span>Đi ngay</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Khung soi đèn hiện trường */}
      <FlashlightLayer
        mode={lightMode}
        onLightPositionChange={setLightPosition}
        className="h-[520px] w-full rounded-2xl border border-slate-600/60 bg-slate-950"
      >
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${sceneBg}')` }}
        />

        {currentClues.map((clue) => {
          const isFound = foundIds.includes(clue.id);
          const isHidden = clue.requires_uv && lightMode !== 'UV' && !isFound;
          const isLit =
            isFound || lightMode === 'NORMAL' || isClueIlluminated(clue);
          if (isHidden || !isLit) return null;

          return (
            <button
              key={clue.id}
              type="button"
              aria-label={isFound ? clue.name : `Kiểm tra ${clue.requires_uv ? 'dấu vết UV' : 'dấu vết'} tại hiện trường`}
              onClick={() => {
                playSoundEffect('paper');
                if (isFound) {
                  setLastFound(clue);
                  return;
                }
                setInspectedClue(clue);
              }}
              style={{
                left: `${clue.hotspot_x}%`,
                top: `${clue.hotspot_y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute z-30 flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-bold backdrop-blur-md transition hover:scale-110 ${
                isFound
                  ? 'border-emerald-400 bg-emerald-950/80 text-emerald-300'
                  : clue.requires_uv
                  ? 'animate-pulse border-purple-400 bg-purple-950/85 text-purple-200'
                  : 'border-amber-400 bg-slate-950/80 text-amber-300'
              }`}
            >
              {isFound ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              <span>
                #{getClueNumber(allClues, clue.id)}{' '}
                {isFound ? clue.name : clue.requires_uv ? 'Dấu vết UV' : 'Dấu vết'}
              </span>
            </button>
          );
        })}
      </FlashlightLayer>

      {inspectedClue && !foundIds.includes(inspectedClue.id) && (
        <GlassCard className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Ghi nhận vật chứng #{getClueNumber(allClues, inspectedClue.id)}: {inspectedClue.name}
            </div>
            <p className="mt-1 text-sm text-slate-200">
              {inspectedClue.description || 'Chưa có mô tả chi tiết cho vật chứng này.'}
            </p>
            {inspectedClue.forensic_match_target && (
              <p className="mt-2 text-xs text-cyan-300">
                Mẫu này cần được gửi đến phòng pháp y để đối chiếu.
              </p>
            )}
            {(inspectedClue.forensic_method || inspectedClue.forensic_hint) && (
              <div className="mt-3 rounded-lg border border-cyan-500/25 bg-cyan-950/25 p-3 text-xs">
                <div className="font-black uppercase tracking-wide text-cyan-200">
                  Gợi ý xử lý tại phòng pháp y
                </div>
                {inspectedClue.forensic_method && (
                  <div className="mt-1 text-cyan-100">
                    Loại xét nghiệm:{' '}
                    {getForensicMethodLabel(inspectedClue.forensic_method)}
                  </div>
                )}
                {inspectedClue.forensic_hint && (
                  <p className="mt-1 text-slate-200">{inspectedClue.forensic_hint}</p>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => handleCollect(inspectedClue)}
            className="shrink-0 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-400"
          >
            Thu thập vật chứng
          </button>
        </GlassCard>
      )}

      {lastFound && (
        <GlassCard className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Vật chứng #{getClueNumber(allClues, lastFound.id)}: {lastFound.name}
            </div>
            <p className="mt-1 text-sm text-slate-200">{lastFound.description}</p>
            {lastFound.forensic_hint && (
              <p className="mt-1 text-xs text-cyan-200">
                Pháp y: {lastFound.forensic_hint}
              </p>
            )}
          </div>
          <span className="rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
            ĐÃ LƯU
          </span>
        </GlassCard>
      )}
    </div>
  );
}
