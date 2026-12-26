'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  X,
  Zap,
  Check,
  ClipboardList,
  Sparkles,
  ShoppingBag,
  UsersRound,
  Trophy,
} from 'lucide-react';
import { performPlayerWalletAction, PlayerWalletActionError } from '@/lib/progress';

type BottomModal = 'quests' | 'events' | 'shop' | 'guild' | 'achievements' | null;

export function BottomBar() {
  const [modal, setModal] = useState<BottomModal>(null);
  const [msg, setMsg] = useState('');
  const [claimedDaily, setClaimedDaily] = useState(false);

  const getDailyClaimDate = () =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

  useEffect(() => {
    const syncDailyClaim = () => {
      const dateKey = getDailyClaimDate();
      setClaimedDaily(localStorage.getItem('daily_claim_date') === dateKey);
    };

    syncDailyClaim();
    const timer = window.setInterval(syncDailyClaim, 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const showToast = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 2500);
  };

  const handleBuyEnergy = async () => {
    try {
      const result = await performPlayerWalletAction('buy_energy');
      showToast(
        result.already_claimed
          ? 'Giao dịch này đã được xử lý.'
          : 'Đã mua +30 Năng lượng!'
      );
    } catch (error) {
      showToast(
        error instanceof PlayerWalletActionError
          ? error.message
          : 'Không thể mua năng lượng lúc này.'
      );
    }
  };

  const handleClaimDaily = async () => {
    if (claimedDaily) return;
    try {
      const result = await performPlayerWalletAction('daily');
      localStorage.setItem('daily_claim_date', getDailyClaimDate());
      setClaimedDaily(true);
      showToast(
        result.already_claimed
          ? 'Bạn đã nhận thưởng điểm danh hôm nay.'
          : 'Đã nhận thưởng điểm danh: +300 Xu & +20 Sao!'
      );
    } catch (error) {
      showToast(
        error instanceof PlayerWalletActionError
          ? error.message
          : 'Không thể nhận thưởng điểm danh.'
      );
    }
  };

  const navItems: { id: BottomModal; label: string; icon: typeof ClipboardList }[] = [
    { id: 'quests', label: 'Nhiệm vụ', icon: ClipboardList },
    { id: 'events', label: 'Sự kiện', icon: Sparkles },
    { id: 'shop', label: 'Cửa hàng', icon: ShoppingBag },
    { id: 'guild', label: 'Hội thám tử', icon: UsersRound },
    { id: 'achievements', label: 'Thành tựu', icon: Trophy },
  ];

  return (
    <>
      <footer className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 rounded-2xl border border-slate-700/70 bg-slate-950/80 p-3 text-slate-300 shadow-xl shadow-black/20 backdrop-blur-xl md:flex-row md:items-center md:justify-between md:p-3">
        <nav aria-label="Tiện ích thám tử" className="flex flex-wrap items-center gap-2">
          <Link
            href="/home"
            aria-current="page"
            className="inline-flex items-center gap-2 rounded-lg border border-amber-400/60 bg-amber-400/15 px-3 py-2 text-[10px] font-black uppercase text-amber-100"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span>Trạm chỉ huy</span>
          </Link>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setModal(item.id)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-2 text-[10px] font-bold transition hover:border-amber-400/50 hover:bg-amber-400/10 hover:text-amber-200"
            >
              <item.icon className="h-3.5 w-3.5 text-amber-300" />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="text-[10px] font-medium text-slate-400">
          Hồ sơ được lưu tự động • Chúc thám tử phá án thành công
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
