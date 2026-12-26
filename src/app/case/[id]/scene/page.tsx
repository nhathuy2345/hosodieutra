'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Camera,
  Flashlight,
  Sparkles,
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
import { SurveillanceMonitor } from '@/components/game/SurveillanceMonitor';
import {
  parseSurveillanceConfig,
  SurveillanceConfig,
} from '@/lib/surveillance';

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
  const viewParam = searchParams.get('view') || '';

  const [lightMode, setLightMode] = useState<LightMode>('FLASHLIGHT');
  const [lightPosition, setLightPosition] = useState<LightPosition | null>(null);
  const [locations, setLocations] = useState<LocationItem[]>(FALLBACK_LOCATIONS);
  const [activeLocId, setActiveLocId] = useState<string>('loc-warehouse');
  const [allClues, setAllClues] = useState<ClueItem[]>([]);
  const [foundIds, setFoundIds] = useState<string[]>([]);
  const [surveillanceConfig, setSurveillanceConfig] =
    useState<SurveillanceConfig | null>(null);
  const [surveillanceError, setSurveillanceError] = useState('');
  const [sceneView, setSceneView] = useState<'scene' | 'cctv'>('scene');
  const [lastFound, setLastFound] = useState<ClueItem | null>(null);
  const [inspectedClue, setInspectedClue] = useState<ClueItem | null>(null);
  const [sceneCompleted, setSceneCompleted] = useState(false);

  useEffect(() => {
    setSceneView(
      viewParam === 'cctv' && surveillanceConfig ? 'cctv' : 'scene'
    );
  }, [viewParam, surveillanceConfig]);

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
      const [
        { data: locs },
        { data: clueData },
        { data: caseData, error: caseError },
      ] = await Promise.all([
        supabase.from('locations').select('*').eq('case_id', caseId),
        supabase.from('clues').select('*').eq('case_id', caseId),
        supabase
          .from('cases')
          .select('surveillance_config')
          .eq('id', caseId)
          .maybeSingle(),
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

      if (caseError) {
        setSurveillanceConfig(null);
        setSurveillanceError(
          `Không tải được cấu hình camera: ${caseError.message}`
        );
      } else {
        const rawConfig = caseData?.surveillance_config;
        const config = rawConfig ? parseSurveillanceConfig(rawConfig) : null;
        const invalidClueReference = config?.cameras.some((camera) =>
          camera.frames.some(
            (frame) =>
              frame.clue_id !== null &&
              !loadedClues.some((clue) => clue.id === frame.clue_id)
          )
        );
        setSurveillanceConfig(invalidClueReference ? null : config);
        setSurveillanceError(
          rawConfig && !config
            ? 'Cấu hình camera chưa đúng định dạng. Hãy kiểm tra trong Admin.'
            : invalidClueReference
            ? 'Khung hình camera đang liên kết tới vật chứng không thuộc vụ án này. Hãy kiểm tra trong Admin.'
            : ''
        );
      }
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
            Tổng tiến độ hiện trường: {totalFoundAll}/{allClues.length} vật chứng (Dấu vết chỉ lộ trong vùng sáng của đèn pin/UV.)
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => setSceneView('scene')}
            aria-pressed={sceneView === 'scene'}
            className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold sm:flex-none ${
              sceneView === 'scene'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Search className="h-4 w-4" />
            Khám nghiệm
          </button>
          {surveillanceConfig && (
            <button
              type="button"
              onClick={() => setSceneView('cctv')}
              aria-pressed={sceneView === 'cctv'}
              className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold sm:flex-none ${
                sceneView === 'cctv'
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Camera className="h-4 w-4" />
              Camera giám sát
            </button>
          )}
          {sceneView === 'scene' && (
            <>
              {[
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
                    className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition sm:flex-none sm:px-3.5 ${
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
            </>
          )}
        </div>
      </div>

      {surveillanceError && (
        <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-3 text-xs text-rose-200">
          {surveillanceError}
        </p>
      )}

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

      {sceneView === 'cctv' && surveillanceConfig ? (
        <SurveillanceMonitor
          caseId={caseId}
          config={surveillanceConfig}
          clues={allClues}
          foundClueIds={foundIds}
          onCollectClue={handleCollect}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Cột trái: MỤC TIÊU HIỆN TRƯỜNG & CÔNG CỤ */}
          <GlassCard className="order-2 flex flex-col justify-between gap-4 p-4 lg:order-1 lg:col-span-3">
            <div className="space-y-3">
              <div className="border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-amber-400">
                MỤC TIÊU HIỆN TRƯỜNG
              </div>
              <div className="text-xs text-slate-400">
                Vật chứng:{' '}
                <span className="font-bold text-slate-100">
                  {currentClues.filter((c) => foundIds.includes(c.id)).length}/
                  {currentClues.length}
                </span>
              </div>
              <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
                {currentClues.map((clue) => {
                  const isFound = foundIds.includes(clue.id);
                  return (
                    <div
                      key={clue.id}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                        isFound
                          ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200'
                          : 'border-slate-800 bg-slate-900/70 text-slate-300'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isFound ? 'text-emerald-400' : 'text-slate-600'
                        }`}
                      />
                      <span className="truncate">
                        {isFound ? clue.name : `Dấu vết #${getClueNumber(allClues, clue.id)}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                CÔNG CỤ
              </div>
              <button
                type="button"
                onClick={() => setLightMode('FLASHLIGHT')}
                className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  lightMode === 'FLASHLIGHT'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                <span>Kính lúp / Đèn pin</span>
              </button>
              <button
                type="button"
                onClick={() => setLightMode('UV')}
                className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  lightMode === 'UV'
                    ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Đèn UV</span>
              </button>
            </div>
          </GlassCard>

          {/* Cột giữa: Hiện trường tương tác */}
          <div className="order-1 space-y-3 lg:order-2 lg:col-span-6">
            <FlashlightLayer
              mode={lightMode}
              onLightPositionChange={setLightPosition}
              className="h-[min(68vh,520px)] min-h-[360px] w-full rounded-2xl border border-slate-600/60 bg-slate-950 md:h-[520px]"
            >
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url('${sceneBg}')` }}
          />

          {currentClues.map((clue) => {
            const isFound = foundIds.includes(clue.id);
            const isHidden = clue.requires_uv && lightMode !== 'UV' && !isFound;
            const isLit = isFound || isClueIlluminated(clue);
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
                className={`absolute z-30 flex min-h-11 max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-full border-2 px-2.5 py-2 text-[11px] font-bold backdrop-blur-md transition hover:scale-110 sm:px-3 sm:text-xs ${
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

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/85 p-2.5">
              <button
                type="button"
                onClick={() =>
                  setLightMode((m) => (m === 'FLASHLIGHT' ? 'UV' : 'FLASHLIGHT'))
                }
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold uppercase text-slate-200 hover:border-amber-400/50"
              >
                ĐỔI CÔNG CỤ ({lightMode === 'UV' ? 'ĐÈN UV' : 'ĐÈN PIN'})
              </button>
              <button
                type="button"
                onClick={() => router.push(`/case/${caseId}/lab`)}
                className="rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 px-4 py-2 text-xs font-black uppercase tracking-wider text-slate-950 hover:brightness-110"
              >
                HOÀN THÀNH THU THẬP
              </button>
            </div>
          </div>

          {/* Cột phải: VẬT CHỨNG ĐÃ THU THẬP */}
          <GlassCard className="order-3 flex flex-col gap-3 p-4 lg:col-span-3">
            <div className="border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-amber-400">
              VẬT CHỨNG ĐÃ THU THẬP
            </div>
            {currentClues.filter((c) => foundIds.includes(c.id)).length > 0 ? (
              <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                {currentClues
                  .filter((c) => foundIds.includes(c.id))
                  .map((clue) => (
                    <button
                      key={clue.id}
                      type="button"
                      onClick={() => setLastFound(clue)}
                      className="w-full rounded-lg border border-slate-800 bg-slate-900/80 p-2.5 text-left transition hover:border-amber-400/50"
                    >
                      <div className="text-xs font-bold text-amber-200">
                        {clue.name}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">
                        {clue.description}
                      </div>
                    </button>
                  ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Di chuyển đèn pin hoặc đèn UV trên hiện trường để phát hiện và thu thập vật chứng.
              </p>
            )}
          </GlassCard>
        </div>
      )}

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
