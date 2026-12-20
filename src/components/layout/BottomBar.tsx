'use client';

import React, { useState } from 'react';
import { X, Zap, Check } from 'lucide-react';
import { loadProfile, updateProfile } from '@/lib/progress';

type BottomModal = 'quests' | 'events' | 'shop' | 'guild' | 'achievements' | null;

export function BottomBar() {
  const [modal, setModal] = useState<BottomModal>(null);
  const [msg, setMsg] = useState('');
  const [claimedDaily, setClaimedDaily] = useState(false);

  const showToast = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 2500);
  };

  const handleBuyEnergy = async () => {
    const profile = await loadProfile();
    if (profile.coins < 200) {
      showToast('Không đủ 200 Xu!');
      return;
    }
    await updateProfile({
      coins: profile.coins - 200,
      energy: Math.min(profile.max_energy, profile.energy + 30),
    });
    showToast('Đã mua +30 Năng lượng! (F5 để thấy trên TopBar)');
  };

  const handleClaimDaily = async () => {
    if (claimedDaily) return;
    const profile = await loadProfile();
    await updateProfile({
      coins: profile.coins + 300,
      stars: profile.stars + 20,
    });
    setClaimedDaily(true);
    showToast('Đã nhận thưởng điểm danh: +300 Xu & +20 Sao!');
  };

  const navItems: { id: BottomModal; label: string }[] = [
    { id: 'quests', label: 'NHIỆM VỤ HẰNG NGÀY' },
    { id: 'events', label: 'SỰ KIỆN' },
    { id: 'shop', label: 'CỬA HÀNG' },
    { id: 'guild', label: 'HỘI THÁM TỬ' },
    { id: 'achievements', label: 'THÀNH TỰU' },
  ];

  return (
    <>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/40 bg-slate-950/70 px-6 py-2.5 pl-16 text-[11px] font-bold tracking-wider text-slate-300 backdrop-blur-md">
        <nav className="flex flex-wrap items-center gap-4">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setModal(item.id)}
              className="uppercase transition hover:text-amber-300"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="hidden text-[10px] font-medium text-slate-400 md:block">
          Manh mối mới được cập nhật tại Phố Cổ • Tin tức: Sự kiện mùa giải mới
        </div>
      </footer>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-600/60 bg-slate-900 p-5 text-slate-100 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-amber-400">
                {navItems.find((i) => i.id === modal)?.label}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {msg && (
              <div className="mb-3 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
                {msg}
              </div>
            )}

            {modal === 'quests' && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-950/70 p-3">
                  <div>
                    <div className="font-bold text-white">Điểm danh hằng ngày</div>
                    <div className="text-slate-400">Thưởng: +300 Xu, +20 Sao</div>
                  </div>
                  <button
                    type="button"
                    disabled={claimedDaily}
                    onClick={handleClaimDaily}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 font-black uppercase text-slate-950 hover:bg-amber-400 disabled:bg-emerald-700 disabled:text-white"
                  >
                    {claimedDaily ? <Check className="h-4 w-4" /> : 'Nhận'}
                  </button>
                </div>
              </div>
            )}

            {modal === 'shop' && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-950/70 p-3">
                  <div className="flex items-center gap-2">
                    <Zap className="h-5 w-5 text-amber-400" />
                    <div>
                      <div className="font-bold text-white">Cà phê thám tử (+30 NL)</div>
                      <div className="text-slate-400">Giá: 200 Xu</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleBuyEnergy}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 font-black uppercase text-slate-950 hover:bg-amber-400"
                  >
                    Mua
                  </button>
                </div>
              </div>
            )}

            {modal === 'events' && (
              <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-xs text-slate-300">
                <div className="font-bold text-amber-300">Sự kiện: Đêm Bến Cảng</div>
                <p className="mt-1">Hoàn thành vụ án VA-001 để nhận huy hiệu đặc biệt.</p>
              </div>
            )}

            {modal === 'guild' && (
              <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-xs text-slate-300">
                Tính năng tổ đội thám tử đang chuẩn bị mở trong bản cập nhật tới.
              </div>
            )}

            {modal === 'achievements' && (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between rounded-lg border border-slate-700 bg-slate-950/60 p-3">
                  <span>Phá án đầu tiên</span>
                  <span className="text-amber-300">Chưa đạt</span>
                </div>
                <div className="flex justify-between rounded-lg border border-slate-700 bg-slate-950/60 p-3">
                  <span>Thu thập đủ 3 manh mối</span>
                  <span className="text-amber-300">Đang tiến hành</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
