'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  HelpCircle,
  Lock,
  MapPin,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  Search,
  User,
  Zap,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LocationItem } from '@/lib/types';
import { isLocationUnlocked } from '@/lib/game-helpers';
import { loadProfile, loadProgress, updateProfile } from '@/lib/progress';

const FALLBACK_LOCATIONS: LocationItem[] = [
  {
    id: 'loc-warehouse',
    case_id: 'VA-001',
    name: 'Kho số 4 - Bến Cảng',
    description: 'Hiện trường chính nơi phát hiện thi thể nạn nhân Lê Minh.',
    map_x: 24,
    map_y: 35,
    energy_cost: 10,
    unlock_clue_id: null,
    scene_bg_url: '/images/scenes/kho-so-4.jpg',
  },
  {
    id: 'loc-house',
    case_id: 'VA-001',
    name: 'Nhà riêng Trần Hùng',
    description: 'Tìm kiếm dấu vết đột nhập và sổ ghi nợ.',
    map_x: 50,
    map_y: 52,
    energy_cost: 10,
    unlock_clue_id: null,
    scene_bg_url: '/images/scenes/nha-tran-hung.jpg',
  },
  {
    id: 'loc-club',
    case_id: 'VA-001',
    name: 'Câu lạc bộ Ánh Đêm',
    description: 'Cần tìm thấy Chìa khóa vạn năng để mở khóa địa điểm này.',
    map_x: 78,
    map_y: 62,
    energy_cost: 15,
    unlock_clue_id: 'clue_key',
    scene_bg_url: '/images/scenes/clb-anh-dem.jpg',
  },
];

type PinFilter = 'all' | 'alert' | 'clue' | 'suspect' | 'trade';

export default function CityMapPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const caseId = params?.id || 'VA-001';

  const [locations, setLocations] = useState<LocationItem[]>(FALLBACK_LOCATIONS);
  const [selected, setSelected] = useState<LocationItem>(FALLBACK_LOCATIONS[0]);
  const [foundClues, setFoundClues] = useState<string[]>([]);
  const [totalClues, setTotalClues] = useState<number>(0);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [cluesByLocation, setCluesByLocation] = useState<Record<string, string[]>>({});
  const [zoom, setZoom] = useState<number>(1);
  const [activeFilter, setActiveFilter] = useState<PinFilter>('all');
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchMapData() {
      const [{ data: locData }, { data: clueData }, progress] = await Promise.all([
        supabase.from('locations').select('*').eq('case_id', caseId),
        supabase.from('clues').select('id, location_id').eq('case_id', caseId),
        loadProgress(caseId),
      ]);

      if (!active) return;

      if (locData && locData.length > 0) {
        setLocations(locData);
        setSelected(locData[0]);
      }

      const grouped: Record<string, string[]> = {};
      if (clueData) {
        setTotalClues(clueData.length);
        for (const c of clueData) {
          if (!c.location_id) continue;
          if (!grouped[c.location_id]) grouped[c.location_id] = [];
          grouped[c.location_id].push(c.id);
        }
      }
      setCluesByLocation(grouped);

      const savedLocal = localStorage.getItem(`clues_${caseId}`);
      const localClues: string[] = savedLocal ? JSON.parse(savedLocal) : [];
      const mergedClues =
        progress?.found_clues && progress.found_clues.length > 0
          ? progress.found_clues
          : localClues;

      setFoundClues(mergedClues);
      setProgressPercent(progress?.progress_percent ?? 0);
    }

    fetchMapData();
    return () => {
      active = false;
    };
  }, [caseId]);

  const unlocked = isLocationUnlocked(selected, foundClues);

  const locationStatuses = useMemo(() => {
    const map: Record<string, 'completed' | 'active' | 'pending' | 'locked'> = {};
    locations.forEach((loc, idx) => {
      const isOpen = isLocationUnlocked(loc, foundClues);
      if (!isOpen) {
        map[loc.id] = 'locked';
        return;
      }
      const locClues = cluesByLocation[loc.id] || [];
      if (locClues.length > 0 && locClues.every((cid) => foundClues.includes(cid))) {
        map[loc.id] = 'completed';
      } else if (selected.id === loc.id || idx === 0) {
        map[loc.id] = 'active';
      } else {
        map[loc.id] = 'pending';
      }
    });
    return map;
  }, [locations, foundClues, cluesByLocation, selected.id]);

  const handleGoToLocation = async () => {
    if (!unlocked || moving) return;
    setMoving(true);
    try {
      const profile = await loadProfile();
      if (profile.energy < selected.energy_cost) {
        alert(`Không đủ năng lượng! Cần ${selected.energy_cost} NL.`);
        return;
      }
      await updateProfile({ energy: profile.energy - selected.energy_cost });
      router.push(`/case/${caseId}/scene?loc=${selected.id}`);
    } finally {
      setMoving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 lg:relative lg:block lg:h-[calc(100vh-140px)] lg:min-h-[580px] lg:w-full lg:overflow-hidden lg:rounded-2xl lg:border lg:border-slate-700/70 lg:bg-slate-950 lg:shadow-2xl">
      {/* Bản đồ thành phố với zoom */}
      <div className="relative h-[360px] w-full overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-950 sm:h-[440px] lg:absolute lg:inset-0 lg:h-full lg:rounded-none lg:border-0">
        <div
          className="absolute inset-0 transition-transform duration-300 ease-out"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
        >
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/images/city-map.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/35 via-slate-950/20 to-slate-950/60" />

        {/* Các điểm ghim trên bản đồ */}
        {locations.map((loc) => {
          const status = locationStatuses[loc.id] || 'pending';
          const isActive = selected.id === loc.id;
          const isDimmed =
            (activeFilter === 'alert' && status !== 'active') ||
            (activeFilter === 'clue' && status !== 'pending' && status !== 'completed');

          return (
            <button
              key={loc.id}
              type="button"
              onClick={() => setSelected(loc)}
              style={{
                left: `${loc.map_x}%`,
                top: `${loc.map_y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`group absolute z-10 flex flex-col items-center gap-1.5 transition-all duration-200 ${
                isDimmed ? 'opacity-40' : 'opacity-100'
              } ${isActive ? 'z-20 scale-110' : 'hover:scale-105'}`}
            >
              <div className="relative flex items-center justify-center">
                {isActive && (
                  <span className="absolute h-12 w-12 animate-ping rounded-full bg-rose-500/30" />
                )}
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 shadow-lg backdrop-blur-md transition ${
                    isActive
                      ? 'border-rose-400 bg-rose-600/90 text-white shadow-[0_0_24px_rgba(244,63,94,0.6)]'
                      : status === 'completed'
                      ? 'border-emerald-400 bg-emerald-600/85 text-white'
                      : status === 'locked'
                      ? 'border-slate-600 bg-slate-900/90 text-slate-400'
                      : 'border-amber-400 bg-amber-500/85 text-slate-950'
                  }`}
                >
                  {status === 'locked' ? (
                    <Lock className="h-4 w-4" />
                  ) : status === 'completed' ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : isActive ? (
                    <MapPin className="h-5 w-5" />
                  ) : (
                    <HelpCircle className="h-4 w-4" />
                  )}
                </div>
              </div>

              <div
                className={`max-w-[170px] rounded-lg border px-2.5 py-1 text-center text-[11px] font-bold shadow-md backdrop-blur-md ${
                  isActive
                    ? 'border-rose-400/60 bg-slate-950/90 text-rose-200'
                    : 'border-slate-600/60 bg-slate-900/85 text-slate-100'
                }`}
              >
                <div className="truncate">{loc.name}</div>
                {isActive && (
                  <div className="text-[10px] font-normal text-slate-400">
                    ({caseId})
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Công cụ Zoom góc phải trên bản đồ */}
      <div className="pointer-events-auto absolute right-3 top-3 z-20 flex flex-col gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/85 p-1.5 backdrop-blur-md lg:right-4 lg:top-4">
        <button
          type="button"
          title="Đặt lại góc nhìn"
          onClick={() => setZoom(1)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-amber-400"
        >
          <Compass className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Phóng to"
          onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-amber-400"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Thu nhỏ"
          onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.15).toFixed(2)))}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-amber-400"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Toàn cảnh"
          onClick={() => setZoom(1)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-amber-400"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>
      </div>

      {/* Container cho 2 panel trên mobile/tablet, nổi trên desktop */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:contents">
      {/* Panel trái: KHU VỰC ĐIỀU TRA */}
      <div className="pointer-events-auto flex w-full flex-col gap-3 rounded-xl border border-slate-700/80 bg-slate-950/90 p-4 backdrop-blur-md lg:absolute lg:left-4 lg:top-4 lg:z-20 lg:w-[290px]">
        <div className="border-b border-slate-800 pb-2">
          <h2 className="text-xs font-black uppercase tracking-widest text-amber-400">
            KHU VỰC ĐIỀU TRA
          </h2>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-300">
            <span>Tiến độ:</span>
            <span className="font-bold text-amber-400">{progressPercent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Manh mối đã tìm:</span>
            <span className="font-semibold text-slate-200">
              {foundClues.length}/{totalClues > 0 ? totalClues : '?'}
            </span>
          </div>
        </div>

        <div className="mt-1 space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Địa điểm điều tra:
          </div>
          <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
            {locations.map((loc, index) => {
              const status = locationStatuses[loc.id] || 'pending';
              const isSelected = selected.id === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => setSelected(loc)}
                  className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    isSelected
                      ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                      : status === 'completed'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/15'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-bold">
                      {index + 1}. {loc.name}
                    </div>
                    <div className="text-[10px] opacity-80">
                      {status === 'completed'
                        ? 'Đã hoàn thành'
                        : status === 'locked'
                        ? 'Chưa mở khóa'
                        : status === 'active'
                        ? 'Đang khám nghiệm'
                        : 'Cần điều tra'}
                    </div>
                  </div>
                  {status === 'completed' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : status === 'locked' ? (
                    <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                  ) : status === 'active' ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                  ) : (
                    <HelpCircle className="h-4 w-4 shrink-0 text-amber-300" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Panel phải dưới: Bộ lọc & Đi đến địa điểm */}
      <div className="pointer-events-auto w-full rounded-xl border border-slate-700/80 bg-slate-950/90 p-3.5 backdrop-blur-md lg:absolute lg:bottom-4 lg:right-4 lg:z-20 lg:w-[290px]">
        <div className="mb-2.5 flex items-center justify-between border-b border-slate-800 pb-2">
          <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
            PHÂN LOẠI & TÁC VỤ
          </span>
          <span className="flex items-center gap-1 text-[11px] font-bold text-amber-400">
            <Zap className="h-3.5 w-3.5" />
            {selected.energy_cost} NL
          </span>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'alert' ? 'all' : 'alert')}
            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 font-semibold transition ${
              activeFilter === 'alert'
                ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
            <span>CẢNH BÁO</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter(activeFilter === 'clue' ? 'all' : 'clue')}
            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 font-semibold transition ${
              activeFilter === 'clue'
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            <Search className="h-3.5 w-3.5 text-amber-400" />
            <span>MANH MỐI</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1.5 font-semibold text-slate-300 transition hover:border-slate-600"
          >
            <User className="h-3.5 w-3.5 text-sky-400" />
            <span>TẤT CẢ</span>
          </button>
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/40 px-2 py-1.5 text-slate-400">
            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
            <span className="truncate">{selected.name}</span>
          </div>
        </div>

        <p className="mb-3 line-clamp-2 text-xs text-slate-300">
          {selected.description}
        </p>

        {!unlocked && (
          <div className="mb-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300">
            Cần vật chứng <strong>{selected.unlock_clue_id}</strong> để mở khóa.
          </div>
        )}

        <button
          type="button"
          disabled={!unlocked || moving}
          onClick={handleGoToLocation}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Navigation className="h-4 w-4" />
          <span>{unlocked ? 'ĐI ĐẾN ĐỊA ĐIỂM' : 'CHƯA MỞ KHÓA'}</span>
        </button>
      </div>

      {/* Chú thích nhỏ góc trái dưới */}
      <div className="pointer-events-none hidden text-[11px] text-slate-400 lg:absolute lg:bottom-3 lg:left-4 lg:z-10 lg:block">
        Bản đồ được cập nhật liên tục dựa theo chứng cứ
      </div>
      </div>
    </div>
  );
}
