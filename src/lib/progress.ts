import { supabase } from '@/lib/supabase';

export interface PlayerProgress {
  player_id: string;
  case_id: string;
  found_clues: string[];
  scanned_clues: string[];
  board_links: {
    from: string;
    to: string;
    label?: string;
    supporting_clue_id?: string;
  }[];
  stress_level: number;
  verdict_stress: number;
  timeline_done: boolean;
  progress_percent: number;
  is_solved: boolean;
  updated_at?: string;
}

const PLAYER_KEY = 'hoso_player_id';
const PENDING_REWARD_KEY_PREFIX = 'hoso_pending_rewards_';

export function setCurrentPlayerId(id: string) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(PLAYER_KEY, id);
  }
}

/** Lấy hoặc tạo mã người chơi ẩn danh lưu trong localStorage */
export function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return 'guest-local';
  let id = localStorage.getItem(PLAYER_KEY);
  if (!id) {
    id = `player_${crypto.randomUUID().slice(0, 8)}`;
    localStorage.setItem(PLAYER_KEY, id);
  }
  return id;
}

/** Tự tính % hoàn thành vụ án */
export function calcProgressPercent(p: Partial<PlayerProgress>): number {
  let score = 0;
  const found = p.found_clues?.length ?? 0;
  const scanned = p.scanned_clues?.length ?? 0;
  const links = p.board_links?.length ?? 0;

  score += Math.min(30, found * 10);       // Tối đa 30%: tìm manh mối
  score += Math.min(20, scanned * 10);     // Tối đa 20%: quét pháp y
  score += Math.min(20, links * 10);       // Tối đa 20%: nối dây đỏ
  if ((p.stress_level ?? 0) >= 100) score += 15; // 15%: thẩm vấn xong
  if (p.timeline_done) score += 15;        // 15%: tái hiện hiện trường

  return Math.min(100, score);
}

/** Đọc tiến trình từ Supabase (fallback về localStorage nếu lỗi mạng) */
export async function loadProgress(caseId: string): Promise<PlayerProgress> {
  const playerId = getOrCreatePlayerId();
  const localKey = `progress_${caseId}`;

  const fallback: PlayerProgress = {
    player_id: playerId,
    case_id: caseId,
    found_clues: [],
    scanned_clues: [],
    board_links: [],
    stress_level: 0,
    verdict_stress: 0,
    timeline_done: false,
    progress_percent: 0,
    is_solved: false,
  };

  try {
    const { data, error } = await supabase
      .from('player_progress')
      .select('*')
      .eq('player_id', playerId)
      .eq('case_id', caseId)
      .maybeSingle();

    if (!error && data) {
      localStorage.setItem(localKey, JSON.stringify(data));
      return data as PlayerProgress;
    }
  } catch {
    // fallback xuống localStorage
  }

  const saved = typeof window !== 'undefined' ? localStorage.getItem(localKey) : null;
  return saved ? { ...fallback, ...JSON.parse(saved) } : fallback;
}

/** Lưu/cập nhật tiến trình lên cả localStorage lẫn Supabase */
export async function saveProgress(
  caseId: string,
  patch: Partial<PlayerProgress>
): Promise<PlayerProgress> {
  const playerId = getOrCreatePlayerId();
  const current = await loadProgress(caseId);

  const merged: PlayerProgress = {
    ...current,
    ...patch,
    player_id: playerId,
    case_id: caseId,
    updated_at: new Date().toISOString(),
  };
  merged.progress_percent = calcProgressPercent(merged);
  merged.is_solved = merged.progress_percent >= 100;

  // Lưu local trước cho mượt
  localStorage.setItem(`progress_${caseId}`, JSON.stringify(merged));
  window.dispatchEvent(new CustomEvent('case-progress-updated', { detail: merged }));

  // Đảm bảo có profile trước khi upsert progress
  await supabase
    .from('player_profiles')
    .upsert({ id: playerId }, { onConflict: 'id' });

  // Lưu lên Supabase
  const { error } = await supabase
    .from('player_progress')
    .upsert(
      {
        player_id: merged.player_id,
        case_id: merged.case_id,
        found_clues: merged.found_clues,
        scanned_clues: merged.scanned_clues,
        board_links: merged.board_links,
        stress_level: merged.stress_level,
        timeline_done: merged.timeline_done,
        progress_percent: merged.progress_percent,
        is_solved: merged.is_solved,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'player_id,case_id' }
    );

  if (error) {
    console.error('Lỗi lưu tiến trình lên Supabase:', error.message);
  }

  return merged;
}

export async function registerCasePlay(caseId: string): Promise<void> {
  const playerId = getOrCreatePlayerId();
  const { error: profileError } = await supabase
    .from('player_profiles')
    .upsert({ id: playerId }, { onConflict: 'id' });

  if (profileError) {
    console.error('Lỗi tạo hồ sơ người chơi khi bắt đầu vụ án:', profileError.message);
    return;
  }

  const { error } = await supabase.from('player_progress').upsert(
    {
      player_id: playerId,
      case_id: caseId,
      found_clues: [],
      scanned_clues: [],
      board_links: [],
      stress_level: 0,
      timeline_done: false,
      progress_percent: 0,
      is_solved: false,
    },
    { onConflict: 'player_id,case_id', ignoreDuplicates: true }
  );

  if (error) {
    console.error('Lỗi ghi nhận lượt chơi lên Supabase:', error.message);
  }
}

// ==========================================
// HỆ THỐNG CẤP ĐỘ & HẠNG (DỰA TRÊN STARS / XP)
// ==========================================

export interface LevelInfo {
  level: number;
  rank: string;
  currentXp: number;       // XP đã tích lũy trong cấp hiện tại
  nextLevelXp: number;     // Tổng XP cần để hoàn thành cấp hiện tại
  progressPercent: number; // % thanh kinh nghiệm (0 - 100)
}

/**
 * Tính Level, Rank và thanh tiến độ từ tổng điểm kinh nghiệm (stars)
 */
export function getLevelInfo(totalStars: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(totalStars) ? totalStars : 0));
  const ranks = [
    { level: 1, minXp: 0, rank: 'Thực Tập Sinh' },
    { level: 2, minXp: 100, rank: 'Điều Tra Viên Tập Sự' },
    { level: 3, minXp: 250, rank: 'Điều Tra Viên' },
    { level: 4, minXp: 450, rank: 'Thám Tử Tư' },
    { level: 5, minXp: 700, rank: 'Chuyên Viên Phân Tích' },
    { level: 6, minXp: 1000, rank: 'Trưởng Nhóm Điều Tra' },
    { level: 7, minXp: 1400, rank: 'Thanh Tra Cao Cấp' },
    { level: 8, minXp: 1900, rank: 'Bậc Thầy Suy Luận' },
    { level: 9, minXp: 2500, rank: 'Thám Tử Huyền Thoại' },
    { level: 10, minXp: 3200, rank: 'Cục Trưởng Điều Tra' },
  ];

  let rankIndex = 0;
  for (let index = ranks.length - 1; index >= 0; index -= 1) {
    if (safeXp >= ranks[index].minXp) {
      rankIndex = index;
      break;
    }
  }

  const currentRank = ranks[rankIndex];
  const nextRank = ranks[rankIndex + 1];
  const currentXp = safeXp - currentRank.minXp;
  const nextLevelXp = nextRank ? nextRank.minXp - currentRank.minXp : 0;
  const progressPercent = nextRank
    ? Math.min(100, Math.round((currentXp / nextLevelXp) * 100))
    : 100;

  return {
    level: currentRank.level,
    rank: currentRank.rank,
    currentXp,
    nextLevelXp,
    progressPercent,
  };
}

export interface PlayerProfile {
  id: string;
  display_name: string;
  rank: string;
  level: number;
  energy: number;
  max_energy: number;
  stars: number;
  coins: number;
  active_case_id: string;
}

const DEFAULT_PROFILE: Omit<PlayerProfile, 'id'> = {
  display_name: 'Thám tử Trần Vũ',
  rank: 'Thực Tập Sinh',
  level: 1,
  energy: 120,
  max_energy: 120,
  stars: 0,
  coins: 1000,
  active_case_id: 'VA-001',
};

/** Đọc hồ sơ người chơi từ Supabase (tự tạo mới nếu chưa có) */
export async function loadProfile(): Promise<PlayerProfile> {
  const playerId = getOrCreatePlayerId();
  const localKey = `profile_${playerId}`;
  const fallback: PlayerProfile = { id: playerId, ...DEFAULT_PROFILE };

  try {
    const { data, error } = await supabase
      .from('player_profiles')
      .select('*')
      .eq('id', playerId)
      .maybeSingle();

    if (!error && data) {
      const info = getLevelInfo(data.stars ?? 0);
      const synced: PlayerProfile = {
        ...fallback,
        ...data,
        level: info.level,
        rank: info.rank,
      };
      localStorage.setItem(localKey, JSON.stringify(synced));
      return synced;
    }

    // Nếu chưa có trên DB thì tạo mới
    const { data: created } = await supabase
      .from('player_profiles')
      .upsert(fallback, { onConflict: 'id' })
      .select()
      .maybeSingle();

    if (created) {
      localStorage.setItem(localKey, JSON.stringify(created));
      return created as PlayerProfile;
    }
  } catch {
    // fallback xuống localStorage
  }

  const saved = typeof window !== 'undefined' ? localStorage.getItem(localKey) : null;
  if (saved) {
    const parsed = { ...fallback, ...JSON.parse(saved) } as PlayerProfile;
    const info = getLevelInfo(parsed.stars ?? 0);
    return { ...parsed, level: info.level, rank: info.rank };
  }
  return fallback;
}

/** Cập nhật năng lượng / sao / tiền */
export async function updateProfile(
  patch: Partial<Pick<PlayerProfile, 'display_name' | 'active_case_id' | 'energy'>>
): Promise<PlayerProfile> {
  const current = await loadProfile();
  const merged: PlayerProfile = { ...current, ...patch };

  localStorage.setItem(`profile_${merged.id}`, JSON.stringify(merged));

  const { error } = await supabase
    .from('player_profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', merged.id);

  if (error) {
    console.error('Lỗi cập nhật hồ sơ người chơi:', error.message);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('player-profile-updated', { detail: merged }));
  }

  return merged;
}

export interface ClaimRewardResult {
  claimed: boolean;
  already_claimed: boolean;
  coins: number;
  stars: number;
  level?: number;
  rank?: string;
}

export type PlayerWalletAction = 'game_reward' | 'daily' | 'mail_gift' | 'buy_energy';

export interface PlayerWalletResult extends ClaimRewardResult {
  playerId: string;
  energy: number;
  max_energy: number;
}

export class PlayerWalletActionError extends Error {
  constructor(
    message: string,
    readonly code: string
  ) {
    super(message);
    this.name = 'PlayerWalletActionError';
  }
}

export async function performPlayerWalletAction(
  action: PlayerWalletAction,
  options: { claimKey?: string } = {}
): Promise<PlayerWalletResult> {
  const requestId = action === 'buy_energy' ? crypto.randomUUID() : undefined;
  const response = await fetch('/api/player/wallet', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({
      action,
      claimKey: options.claimKey,
      requestId,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const code = typeof data.code === 'string' ? data.code : 'WALLET_ERROR';
    const message =
      typeof data.error === 'string' ? data.error : 'Không thể cập nhật phần thưởng.';

    if (code === 'LOGIN_REQUIRED' && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('player-auth-required'));
    }

    throw new PlayerWalletActionError(message, code);
  }

  if (
    typeof data.playerId !== 'string' ||
    typeof data.coins !== 'number' ||
    typeof data.stars !== 'number' ||
    typeof data.energy !== 'number' ||
    typeof data.max_energy !== 'number' ||
    typeof data.claimed !== 'boolean' ||
    typeof data.already_claimed !== 'boolean'
  ) {
    throw new Error('Dữ liệu ví nhận về không hợp lệ.');
  }

  setCurrentPlayerId(data.playerId);
  const current = await loadProfile();
  const info = getLevelInfo(data.stars);
  const updated: PlayerProfile = {
    ...current,
    id: data.playerId,
    coins: data.coins,
    stars: data.stars,
    energy: data.energy,
    max_energy: data.max_energy,
    level: info.level,
    rank: info.rank,
  };
  localStorage.setItem(`profile_${data.playerId}`, JSON.stringify(updated));
  window.dispatchEvent(new CustomEvent('player-profile-updated', { detail: updated }));

  return {
    claimed: data.claimed,
    already_claimed: data.already_claimed,
    coins: data.coins,
    stars: data.stars,
    energy: data.energy,
    max_energy: data.max_energy,
    level: info.level,
    rank: info.rank,
    playerId: data.playerId,
  };
}

function getPendingRewardStorageKey(playerId: string) {
  return `${PENDING_REWARD_KEY_PREFIX}${playerId}`;
}

function queuePendingRewardClaim(playerId: string, claimKey: string) {
  if (typeof window === 'undefined') return;

  const storageKey = getPendingRewardStorageKey(playerId);
  const saved = localStorage.getItem(storageKey);
  let claims: string[] = [];

  if (saved) {
    try {
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        claims = parsed.filter((value): value is string => typeof value === 'string');
      }
    } catch (error) {
      console.error('Không thể đọc danh sách phần thưởng đang chờ:', error);
    }
  }

  if (!claims.includes(claimKey)) {
    localStorage.setItem(storageKey, JSON.stringify([...claims, claimKey]));
  }
}

export async function retryPendingRewardClaims(playerId: string): Promise<void> {
  if (typeof window === 'undefined') return;

  const storageKey = getPendingRewardStorageKey(playerId);
  const saved = localStorage.getItem(storageKey);
  if (!saved) return;

  let claims: unknown;
  try {
    claims = JSON.parse(saved);
  } catch (error) {
    console.error('Không thể đọc danh sách phần thưởng đang chờ:', error);
    return;
  }

  if (!Array.isArray(claims)) {
    console.error('Danh sách phần thưởng đang chờ không hợp lệ.');
    return;
  }

  const remaining: string[] = [];
  for (let index = 0; index < claims.length; index += 1) {
    const claimKey = claims[index];
    if (typeof claimKey !== 'string') continue;

    try {
      await performPlayerWalletAction('game_reward', { claimKey });
    } catch (error) {
      if (error instanceof PlayerWalletActionError && error.code === 'CLAIM_NOT_EARNED') {
        continue;
      }
      remaining.push(claimKey);
      if (error instanceof PlayerWalletActionError && error.code === 'LOGIN_REQUIRED') {
        remaining.push(
          ...claims.slice(index + 1).filter((value): value is string => typeof value === 'string')
        );
        break;
      }
      console.error('Không thể nhận phần thưởng đang chờ:', error);
    }
  }

  if (remaining.length) {
    localStorage.setItem(storageKey, JSON.stringify(remaining));
  } else {
    localStorage.removeItem(storageKey);
  }
}

/**
 * Nhận thưởng 1 lần duy nhất cho tài khoản (chống reload / spam / bug DB-level)
 */
export async function claimRewardOnce(claimKey: string): Promise<void> {
  try {
    await performPlayerWalletAction('game_reward', { claimKey });
  } catch (error) {
    if (error instanceof PlayerWalletActionError && error.code === 'LOGIN_REQUIRED') {
      queuePendingRewardClaim(getOrCreatePlayerId(), claimKey);
      return;
    }
    if (error instanceof PlayerWalletActionError && error.code === 'CLAIM_NOT_EARNED') {
      return;
    }
    queuePendingRewardClaim(getOrCreatePlayerId(), claimKey);
    console.error('Lỗi nhận phần thưởng:', error);
  }
}
