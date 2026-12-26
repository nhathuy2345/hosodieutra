'use client';

import React, { useCallback, useEffect, useState } from 'react';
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
  LogIn,
  UserPlus,
} from 'lucide-react';
import { AudioToggle } from '@/components/audio/AmbientAudio';
import {
  ANNOUNCEMENT_TYPE_LABELS,
  PublicAnnouncement,
} from '@/lib/announcements';
import {
  getOrCreatePlayerId,
  loadProfile,
  updateProfile,
  getLevelInfo,
  PlayerProfile,
  performPlayerWalletAction,
  retryPendingRewardClaims,
  setCurrentPlayerId,
} from '@/lib/progress';

type ModalType = 'settings' | 'mail' | 'trophy' | 'shield' | 'bell' | null;

export function TopBar() {
  const [profile, setProfile] = useState<PlayerProfile>({
    id: 'guest-local',
    display_name: 'Thám tử Trần Vũ',
    rank: 'Thám Tử Tập Sự',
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
  const [accountMode, setAccountMode] = useState<'login' | 'register'>('login');
  const [accountUsername, setAccountUsername] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountName, setAccountName] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [mailError, setMailError] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState<PublicAnnouncement[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);
  const [announcementsError, setAnnouncementsError] = useState('');

  const loadAnnouncements = useCallback(async () => {
    setAnnouncementsLoading(true);
    setAnnouncementsError('');
    try {
      const response = await fetch('/api/announcements', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) {
        setAnnouncementsError(result.error || 'Không tải được thông báo.');
        return;
      }
      setAnnouncements(result.announcements || []);
    } catch (error) {
      console.error('Không thể tải thông báo:', error);
      setAnnouncementsError('Không thể kết nối để tải thông báo.');
    } finally {
      setAnnouncementsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadPlayer = async () => {
      try {
        const response = await fetch('/api/player/session', {
          cache: 'no-store',
          credentials: 'same-origin',
        });
        const session = await response.json();

        if (response.ok && session.authenticated) {
          setCurrentPlayerId(session.playerId);
          localStorage.setItem('hoso_player_username', session.username);
          void retryPendingRewardClaims(session.playerId);
          if (active) setAccountName(session.username);
        } else {
          localStorage.removeItem('hoso_player_username');
          if (active) setAccountName(null);
        }
      } catch (error) {
        console.error('Không thể kiểm tra phiên người chơi:', error);
      }

      const currentProfile = await loadProfile();
      if (active) {
        setProfile(currentProfile);
        setNameInput(currentProfile.display_name);
      }
    };

    void loadPlayer();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  useEffect(() => {
    const handleProfileUpdated = (event: Event) => {
      const updated = (event as CustomEvent<PlayerProfile>).detail;
      if (updated) setProfile(updated);
    };
    const handleAuthRequired = () => {
      setAccountMode('login');
      setAccountError('Đăng nhập để lưu phần thưởng an toàn vào tài khoản.');
      setModal('settings');
    };

    window.addEventListener('player-profile-updated', handleProfileUpdated);
    window.addEventListener('player-auth-required', handleAuthRequired);
    return () => {
      window.removeEventListener('player-profile-updated', handleProfileUpdated);
      window.removeEventListener('player-auth-required', handleAuthRequired);
    };
  }, []);

  useEffect(() => {
    if (!modal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal]);

  const levelInfo = getLevelInfo(profile.stars);
  const canClaimMailGift = levelInfo.level === 1;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    const updated = await updateProfile({ display_name: nameInput.trim() });
    setProfile(updated);
    setModal(null);
  };

  const handleAccountSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAccountError(null);
    const username = accountUsername.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      setAccountError('Tên tài khoản cần 3–20 ký tự: chữ không dấu, số hoặc _.');
      return;
    }
    if (accountPassword.length < 8 || new TextEncoder().encode(accountPassword).length > 72) {
      setAccountError('Mật khẩu cần từ 8 đến 72 byte.');
      return;
    }

    setAccountLoading(true);
    try {
      const response = await fetch('/api/player/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          mode: accountMode,
          username,
          password: accountPassword,
          playerId: accountMode === 'register' ? getOrCreatePlayerId() : undefined,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        setAccountError(result.error || 'Không thể xử lý tài khoản lúc này.');
        return;
      }

      setCurrentPlayerId(result.playerId);
      localStorage.setItem('hoso_player_username', username);
      window.location.reload();
    } catch (error) {
      console.error('Không thể gửi yêu cầu tài khoản:', error);
      setAccountError(
        error instanceof Error
          ? `Không thể kết nối: ${error.message}`
          : 'Không thể kết nối tài khoản. Vui lòng thử lại.'
      );
    } finally {
      setAccountLoading(false);
    }
  };

  const handleClaimMailGift = async () => {
    if (claimedMail) return;
    if (!canClaimMailGift) {
      setMailError('Quà tân thủ chỉ được nhận khi đang ở Lv. 1 - Thám Tử Tập Sự.');
      return;
    }
    setMailError(null);
    try {
      const result = await performPlayerWalletAction('mail_gift');
      setClaimedMail(result.claimed || result.already_claimed);
    } catch (error) {
      setMailError(error instanceof Error ? error.message : 'Không thể nhận quà.');
    }
  };

  return (
    <>
      <header className="mx-auto flex w-full max-w-[1200px] flex-col gap-2 rounded-2xl border border-slate-700/70 bg-slate-950/75 px-3 py-2 shadow-xl shadow-black/20 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between sm:px-4">
        {/* Hồ sơ thám tử */}
        <button
          type="button"
          onClick={() => setModal('settings')}
          className="flex min-w-0 items-center gap-3 text-left transition hover:opacity-90"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-400/10 font-black text-amber-300">
            {profile.display_name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-black uppercase tracking-wider text-white">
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
                {levelInfo.level === 10
                  ? 'MAX'
                  : `${levelInfo.currentXp}/${levelInfo.nextLevelXp} XP`}
              </span>
            </div>
          </div>
        </button>

        {/* Tài nguyên & Các nút tiện ích */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold sm:justify-end sm:gap-3">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-2.5 py-2 text-amber-300">
            <Zap className="h-3.5 w-3.5" />
            <span>{profile.energy}/{profile.max_energy}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-2.5 py-2 text-yellow-300">
            <Star className="h-3.5 w-3.5 fill-yellow-300" />
            <span>{profile.stars}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-2.5 py-2 text-slate-200">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span>{profile.coins.toLocaleString('en-US')}</span>
          </div>

          <div className="flex items-center gap-1 border-l border-slate-700 pl-2 text-slate-300">
            <AudioToggle />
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
              {!claimedMail && canClaimMailGift && (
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
              title="Các cấp thám tử"
              className="rounded-lg p-1.5 transition hover:bg-slate-800 hover:text-amber-300"
            >
              <Shield className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setModal('bell');
                void loadAnnouncements();
              }}
              aria-label={`Thông báo${announcements.length ? `, ${announcements.length} mục đang hiển thị` : ''}`}
              title="Thông báo cập nhật và sự kiện"
              className="relative rounded-lg p-1.5 transition hover:bg-slate-800 hover:text-amber-300"
            >
              <Bell className="h-4 w-4" />
              {announcements.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                  {announcements.length > 9 ? '9+' : announcements.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Modal dùng chung cho 5 nút TopBar */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="topbar-modal-title"
            className={`max-h-[85vh] w-full overflow-y-auto rounded-2xl border border-slate-600/60 bg-slate-900 p-5 text-slate-100 shadow-2xl ${
              modal === 'settings' ? 'max-w-lg' : 'max-w-md'
            }`}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 id="topbar-modal-title" className="text-sm font-black uppercase tracking-wider text-amber-400">
                {modal === 'settings' && 'Cài đặt hồ sơ thám tử'}
                {modal === 'mail' && 'Hộp thư nội bộ'}
                {modal === 'trophy' && 'Bảng thành tựu'}
                {modal === 'shield' && 'Các cấp thám tử'}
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
              <div className="space-y-5">
                <form onSubmit={handleSaveName} className="space-y-3 text-xs">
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
                    className="rounded-lg bg-slate-800 px-4 py-2 font-bold text-slate-200 transition hover:bg-slate-700"
                  >
                    Lưu tên hiển thị
                  </button>
                </form>

                <section className="space-y-3 border-t border-slate-800 pt-4">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-amber-300">
                      Tài khoản & đồng bộ tiến độ
                    </h4>
                    <p className="mt-1 text-[11px] leading-5 text-slate-400">
                      Đăng nhập trên thiết bị khác để tải lại hồ sơ và tiến độ đã lưu trên Supabase.
                    </p>
                    {accountName && (
                      <p className="mt-2 text-xs text-emerald-300">
                        Tài khoản đang dùng: {accountName}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-950 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMode('login');
                        setAccountError(null);
                      }}
                      className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-bold transition ${
                        accountMode === 'login'
                          ? 'bg-slate-700 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      Đăng nhập
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMode('register');
                        setAccountError(null);
                      }}
                      className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-bold transition ${
                        accountMode === 'register'
                          ? 'bg-slate-700 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Tạo tài khoản
                    </button>
                  </div>

                  <form onSubmit={handleAccountSubmit} className="space-y-3 text-xs">
                    <label className="block space-y-1.5 font-bold text-slate-300">
                      Tên tài khoản
                      <input
                        value={accountUsername}
                        onChange={(event) => setAccountUsername(event.target.value)}
                        autoComplete="username"
                        required
                        minLength={3}
                        maxLength={20}
                        pattern="[A-Za-z0-9_]{3,20}"
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 focus:border-amber-400 focus:outline-none"
                      />
                      <span className="block font-normal text-slate-500">
                        3–20 ký tự: chữ không dấu, số hoặc dấu gạch dưới.
                      </span>
                    </label>
                    <label className="block space-y-1.5 font-bold text-slate-300">
                      Mật khẩu
                      <input
                        type="password"
                        value={accountPassword}
                        onChange={(event) => setAccountPassword(event.target.value)}
                        autoComplete={
                          accountMode === 'register' ? 'new-password' : 'current-password'
                        }
                        required
                        minLength={8}
                        maxLength={72}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    {accountError && (
                      <p role="alert" className="text-rose-300">
                        {accountError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={accountLoading}
                      className="w-full rounded-lg bg-amber-500 py-2.5 font-black uppercase tracking-wider text-slate-950 transition hover:bg-amber-400 disabled:cursor-wait disabled:opacity-60"
                    >
                      {accountLoading
                        ? 'Đang xử lý...'
                        : accountMode === 'register'
                          ? 'Tạo tài khoản & lưu tiến độ'
                          : 'Đăng nhập & khôi phục tiến độ'}
                    </button>
                    <p className="text-[10px] leading-4 text-slate-500">
                      Tên tài khoản không phân biệt chữ hoa/thường. Mật khẩu không được lưu trong trình duyệt.
                    </p>
                  </form>
                </section>
              </div>
            )}

            {modal === 'mail' && (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4">
                  <div className="font-bold text-white">Quà chào mừng tân binh</div>
                  <p className="mt-1 text-slate-400">
                    Hội đồng điều tra gửi tặng bạn 500 Xu và +20 Năng lượng để bắt đầu vụ án VA-001.
                  </p>
                  {!canClaimMailGift && !claimedMail && (
                    <p className="mt-2 text-amber-300">
                      Quà tân thủ đã khóa. Chỉ người chơi Lv. 1 - Thám Tử Tập Sự mới có thể nhận.
                    </p>
                  )}
                  {mailError && (
                    <p role="alert" className="mt-2 text-rose-300">
                      {mailError}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={claimedMail || !canClaimMailGift}
                    onClick={handleClaimMailGift}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 py-2 font-black uppercase text-slate-950 hover:bg-amber-400 disabled:bg-emerald-700 disabled:text-white"
                  >
                    {claimedMail ? (
                      <>
                        <Check className="h-4 w-4" /> Đã nhận quà
                      </>
                    ) : !canClaimMailGift ? (
                      'Quà tân thủ đã khóa'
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
                      Cấp thám tử hiện tại:{' '}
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
                      {levelInfo.level === 10
                        ? `${profile.stars} XP`
                        : `${levelInfo.currentXp} / ${levelInfo.nextLevelXp} XP`}
                    </span>
                    <span>
                      {levelInfo.level === 10
                        ? 'Đã đạt cấp tối đa'
                        : `Còn ${levelInfo.nextLevelXp - levelInfo.currentXp} XP để lên cấp`}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/40 p-3 text-[11px]">
                  <div className="mb-1 font-bold uppercase text-slate-400">
                    Lộ trình cấp thám tử
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 1</span>
                    <span>Thám Tử Tập Sự</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 2</span>
                    <span>Trợ Lý Thám Tử</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 3</span>
                    <span>Điều Tra Viên</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 4</span>
                    <span>Thám Tử Tư</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 5</span>
                    <span>Chuyên Gia Phá Án</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 6</span>
                    <span>Trưởng Nhóm Thám Tử</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 7</span>
                    <span>Thanh Tra Cao Cấp</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 8</span>
                    <span>Thám Tử Bậc Thầy</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lvl 9</span>
                    <span>Thám Tử Huyền Thoại</span>
                  </div>
                  <div className="flex justify-between text-amber-300">
                    <span>Lvl 10</span>
                    <span>Đại Thám Tử</span>
                  </div>
                </div>
              </div>
            )}

            {modal === 'bell' && (
              <div className="space-y-3 text-xs text-slate-300">
                {announcementsLoading ? (
                  <p className="py-6 text-center text-slate-400">Đang tải thông báo...</p>
                ) : announcementsError ? (
                  <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-950/30 p-3 text-rose-200">
                    {announcementsError}
                  </p>
                ) : announcements.length === 0 ? (
                  <p className="py-6 text-center text-slate-400">
                    Hiện chưa có cập nhật hoặc sự kiện nào.
                  </p>
                ) : (
                  announcements.map((announcement) => (
                    <article
                      key={announcement.id}
                      className="rounded-xl border border-slate-700 bg-slate-950/60 p-4"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded border border-cyan-400/20 bg-cyan-400/10 px-2 py-1 text-[10px] font-bold text-cyan-200">
                          {ANNOUNCEMENT_TYPE_LABELS[announcement.type]}
                        </span>
                        <time className="text-[10px] text-slate-500">
                          {new Date(announcement.starts_at).toLocaleString('vi-VN')}
                        </time>
                      </div>
                      <h4 className="font-black text-amber-200">{announcement.title}</h4>
                      <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-300">
                        {announcement.message}
                      </p>
                    </article>
                  ))
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
