'use client';

import React, { useEffect, useState } from 'react';
import {
  Bell,
  Mail,
  Settings,
  Shield,
  Star,
  Trophy,
  Zap,
  Coins,
  X,
  Check,
} from 'lucide-react';
import {
  loadProfile,
  updateProfile,
  getLevelInfo,
  PlayerProfile,
} from '@/lib/progress';

type ModalType = 'settings' | 'mail' | 'trophy' | 'shield' | 'bell' | null;

export function TopBar() {
  const [profile, setProfile] = useState<PlayerProfile>({
    id: 'guest-local',
    display_name: 'Thám tử Trần Vũ',
    rank: 'Thanh tra tập sự',
    level: 1,
    energy: 120,
    max_energy: 120,
    stars: 0,
    coins: 1000,
    active_case_id: 'VA-001',
  });
  const [modal, setModal] = useState<ModalType>(null);
  const [nameInput, setNameInput] = useState('');
  const [claimedMail, setClaimedMail] = useState(false);

  useEffect(() => {
    loadProfile().then((p) => {
      setProfile(p);
      setNameInput(p.display_name);
    });
  }, []);

  const levelInfo = getLevelInfo(profile.stars);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    const updated = await updateProfile({ display_name: nameInput.trim() });
    setProfile(updated);
    setModal(null);
  };

  const handleClaimMailGift = async () => {
    if (claimedMail) return;
    const updated = await updateProfile({
      coins: profile.coins + 500,
      energy: Math.min(profile.max_energy, profile.energy + 20),
    });
    setProfile(updated);
    setClaimedMail(true);
  };

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/40 bg-slate-950/60 px-6 py-3 backdrop-blur-md">
        {/* Hồ sơ thám tử */}
        <button
          type="button"
          onClick={() => setModal('settings')}
          className="flex items-center gap-3 text-left transition hover:opacity-90"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/50 bg-slate-900 font-black text-amber-400">
            {profile.display_name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-white">
              {profile.display_name}
            </div>
            <div className="text-[11px] text-amber-300/90">
              {levelInfo.rank} • Lvl {levelInfo.level}
            </div>
            {/* Thanh tiến độ kinh nghiệm (XP) */}
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
              <span className="text-[10px] font-semibold text-slate-400">
                {levelInfo.currentXp}/{levelInfo.nextLevelXp} XP
              </span>
            </div>
          </div>
        </button>

        {/* Tài nguyên & Các nút tiện ích */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
          <div className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-amber-300">
            <Zap className="h-3.5 w-3.5" />
            <span>
              {profile.energy}/{profile.max_energy}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-yellow-300">
            <Star className="h-3.5 w-3.5 fill-yellow-300" />
            <span>{profile.stars}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-slate-200">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span>{profile.coins.toLocaleString('en-US')}</span>
          </div>

          <div className="ml-2 flex items-center gap-2 text-slate-300">
            <button
              type="button"
              onClick={() => setModal('settings')}
              title="Cài đặt hồ sơ"
              className="rounded-lg p-1.5 transition hover:bg-slate-800 hover:text-amber-300"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setModal('mail')}
              title="Hộp thư & Quà"
              className="relative rounded-lg p-1.5 transition hover:bg-slate-800 hover:text-amber-300"
            >
              <Mail className="h-4 w-4" />
              {!claimedMail && (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setModal('trophy')}
              title="Thành tựu"
              className="rounded-lg p-1.5 transition hover:bg-slate-800 hover:text-amber-300"
            >
              <Trophy className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setModal('shield')}
              title="Cấp bậc"
              className="rounded-lg p-1.5 transition hover:bg-slate-800 hover:text-amber-300"
            >
              <Shield className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setModal('bell')}
              title="Thông báo"
              className="rounded-lg p-1.5 transition hover:bg-slate-800 hover:text-amber-300"
            >
              <Bell className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Modal dùng chung cho 5 nút TopBar */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-600/60 bg-slate-900 p-5 text-slate-100 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-amber-400">
                {modal === 'settings' && 'Cài đặt hồ sơ thám tử'}
                {modal === 'mail' && 'Hộp thư nội bộ'}
                {modal === 'trophy' && 'Bảng thành tựu'}
                {modal === 'shield' && 'Hệ thống cấp bậc'}
                {modal === 'bell' && 'Thông báo mới'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modal === 'settings' && (
              <form onSubmit={handleSaveName} className="space-y-4 text-xs">
                <div>
                  <label className="mb-1 block font-bold text-slate-300">
                    Tên hiển thị
                  </label>
                  <input
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-amber-500 py-2.5 font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400"
                >
                  Lưu thay đổi
                </button>
              </form>
            )}

            {modal === 'mail' && (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4">
                  <div className="font-bold text-white">Quà chào mừng tân binh</div>
                  <p className="mt-1 text-slate-400">
                    Hội đồng điều tra gửi tặng bạn 500 Xu và +20 Năng lượng để bắt đầu vụ án VA-001.
                  </p>
                  <button
                    type="button"
                    disabled={claimedMail}
                    onClick={handleClaimMailGift}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 py-2 font-black uppercase text-slate-950 hover:bg-amber-400 disabled:bg-emerald-700 disabled:text-white"
                  >
                    {claimedMail ? (
                      <>
                        <Check className="h-4 w-4" /> Đã nhận quà
                      </>
                    ) : (
                      'Nhận +500 Xu & +20 Năng lượng'
                    )}
                  </button>
                </div>
              </div>
            )}

            {modal === 'trophy' && (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-950/60 p-3">
                  <span>Thám tử tập sự (Vào game lần đầu)</span>
                  <span className="font-bold text-emerald-400">Đạt</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-950/60 p-3">
                  <span>Tích lũy 100 Sao</span>
                  <span className="font-bold text-amber-300">{profile.stars}/100</span>
                </div>
              </div>
            )}

            {modal === 'shield' && (
              <div className="space-y-3 text-xs text-slate-300">
                <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between">
                    <span>
                      Cấp bậc hiện tại:{' '}
                      <strong className="text-amber-300">{levelInfo.rank}</strong>
                    </span>
                    <span className="font-bold text-white">
                      Lvl {levelInfo.level}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500"
                      style={{ width: `${levelInfo.progressPercent}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                    <span>
                      {levelInfo.currentXp} / {levelInfo.nextLevelXp} XP
                    </span>
                    <span>
                      Còn {levelInfo.nextLevelXp - levelInfo.currentXp} XP để lên cấp
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/40 p-3 text-[11px]">
                  <div className="mb-1 font-bold uppercase text-slate-400">
                    Lộ trình thăng hạng
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 1</span>
                    <span>Thanh tra tập sự</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 2 - 3</span>
                    <span>Điều tra viên</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 4 - 6</span>
                    <span>Điều tra viên Chính</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 7 - 9</span>
                    <span>Thám tử Kỳ cựu</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 10 - 14</span>
                    <span>Trưởng ban Điều tra</span>
                  </div>
                  <div className="flex justify-between text-amber-300">
                    <span>Lvl 15+</span>
                    <span>Huyền thoại Phá án</span>
                  </div>
                </div>
              </div>
            )}

            {modal === 'bell' && (
              <div className="space-y-2 text-xs text-slate-300">
                <div className="rounded-lg border border-slate-700 bg-slate-950/60 p-3">
                  Vụ án <strong className="text-amber-300">VA-001: Án mạng ở Bến Cảng</strong> đã sẵn sàng điều tra.
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
