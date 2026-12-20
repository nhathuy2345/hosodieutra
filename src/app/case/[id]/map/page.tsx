'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Lock, MapPin, Navigation, Zap } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LocationItem } from '@/lib/types';
import { isLocationUnlocked } from '@/lib/game-helpers';
import { GlassCard } from '@/components/ui/GlassCard';
import { loadProfile, updateProfile } from '@/lib/progress';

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

export default function CityMapPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const caseId = params?.id || 'VA-001';

  const [locations, setLocations] = useState<LocationItem[]>(FALLBACK_LOCATIONS);
  const [selected, setSelected] = useState<LocationItem>(FALLBACK_LOCATIONS[0]);
  const [foundClues, setFoundClues] = useState<string[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem(`clues_${caseId}`);
    if (saved) setFoundClues(JSON.parse(saved));

    async function fetchLocations() {
      const { data } = await supabase
        .from('locations')
        .select('*')
        .eq('case_id', caseId);
      if (data && data.length > 0) {
        setLocations(data);
        setSelected(data[0]);
      }
    }
    fetchLocations();
  }, [caseId]);

  const unlocked = isLocationUnlocked(selected, foundClues);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Bản đồ thành phố */}
      <div className="relative h-[560px] overflow-hidden rounded-2xl border border-slate-600/50 bg-slate-900 lg:col-span-8">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/images/city-map.jpg')" }}
        />
        <div className="absolute inset-0 bg-slate-950/35" />

        {locations.map((loc) => {
          const isOpen = isLocationUnlocked(loc, foundClues);
          const isActive = selected.id === loc.id;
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
              className={`absolute z-10 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold backdrop-blur-md transition ${
                isActive
                  ? 'scale-105 border-amber-400 bg-amber-500/25 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.45)]'
                  : isOpen
                  ? 'border-slate-400/60 bg-slate-900/80 text-slate-100 hover:border-amber-400/60'
                  : 'border-slate-700 bg-slate-950/85 text-slate-400'
              }`}
            >
              {isOpen ? (
                <MapPin className="h-4 w-4 text-amber-400" />
              ) : (
                <Lock className="h-4 w-4 text-slate-400" />
              )}
              <span className="whitespace-nowrap">{loc.name}</span>
            </button>
          );
        })}
      </div>

      {/* Bảng thông tin địa điểm */}
      <GlassCard className="flex flex-col justify-between p-6 lg:col-span-4">
        <div className="space-y-4">
          <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
            Hành trình điều tra • {caseId}
          </div>
          <h2 className="text-2xl font-black text-white">{selected.name}</h2>
          <p className="text-sm leading-relaxed text-slate-300">
            {selected.description}
          </p>

          <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
            <Zap className="h-4 w-4 text-amber-400" />
            <span>Chi phí di chuyển: {selected.energy_cost} năng lượng</span>
          </div>

          {!unlocked && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              Địa điểm đang bị khóa. Cần thu thập vật chứng{' '}
              <strong>{selected.unlock_clue_id}</strong> để mở.
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!unlocked}
          onClick={async () => {
            const profile = await loadProfile();
            if (profile.energy < selected.energy_cost) {
              alert(`Không đủ năng lượng! Cần ${selected.energy_cost} NL.`);
              return;
            }
            await updateProfile({ energy: profile.energy - selected.energy_cost });
            router.push(`/case/${caseId}/scene?loc=${selected.id}`);
          }}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-3.5 text-sm font-black uppercase tracking-wider text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Navigation className="h-4 w-4" />
          <span>{unlocked ? 'Di chuyển điều tra' : 'Chưa mở khóa'}</span>
        </button>
      </GlassCard>
    </div>
  );
}
