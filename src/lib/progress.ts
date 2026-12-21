import { supabase } from '@/lib/supabase';

export interface PlayerProgress {
  player_id: string;
  case_id: string;
  found_clues: string[];
  scanned_clues: string[];
  board_links: { from: string; to: string; label?: string }[];
  stress_level: number;
  timeline_done: boolean;
  progress_percent: number;
  is_solved: boolean;
}

const PLAYER_KEY = 'hoso_player_id';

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
  };
  merged.progress_percent = calcProgressPercent(merged);
  merged.is_solved = merged.progress_percent >= 100;

  // Lưu local trước cho mượt
  localStorage.setItem(`progress_${caseId}`, JSON.stringify(merged));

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

// ==========================================
// HỆ THỐNG CẤP ĐỘ & HẠNG (DỰA TRÊN STARS / XP)
// ==========================================

export interface LevelInfo {
  level: number;
  rank: string;
  currentXp: number;       // XP hiện có trong cấp hiện tại
  nextLevelXp: number;     // XP cần để lên cấp tiếp theo
  progressPercent: number; // % thanh kinh nghiệm (0 - 100)
}

/**
 * Tính Level, Rank và thanh tiến độ từ tổng điểm kinh nghiệm (stars)
 * Mặc định: cứ 100 XP (stars) lên 1 cấp
 */
export function getLevelInfo(totalStars: number): LevelInfo {
  const safeXp = Math.max(0, totalStars || 0);
  const xpPerLevel = 100;
  const level = Math.floor(safeXp / xpPerLevel) + 1;
  const currentXp = safeXp % xpPerLevel;
  const progressPercent = Math.min(100, Math.round((currentXp / xpPerLevel) * 100));

  let rank = 'Thanh tra tập sự';
  if (level >= 15) rank = 'Huyền thoại Phá án';
  else if (level >= 10) rank = 'Trưởng ban Điều tra';
  else if (level >= 7) rank = 'Thám tử Kỳ cựu';
  else if (level >= 4) rank = 'Điều tra viên Chính';
  else if (level >= 2) rank = 'Điều tra viên';

  return {
    level,
    rank,
    currentXp,
    nextLevelXp: xpPerLevel,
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
  rank: 'Thanh tra tập sự',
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
  patch: Partial<Omit<PlayerProfile, 'id'>>
): Promise<PlayerProfile> {
  const current = await loadProfile();
  const merged: PlayerProfile = { ...current, ...patch };
  const info = getLevelInfo(merged.stars ?? 0);
  merged.level = info.level;
  merged.rank = info.rank;

  localStorage.setItem(`profile_${merged.id}`, JSON.stringify(merged));

  await supabase
    .from('player_profiles')
    .upsert({ ...merged, updated_at: new Date().toISOString() }, { onConflict: 'id' });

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

/**
 * Nhận thưởng 1 lần duy nhất cho tài khoản (chống reload / spam / bug DB-level)
 */
export async function claimRewardOnce(
  claimKey: string,
  coins: number = 0,
  stars: number = 0
): Promise<ClaimRewardResult> {
  const playerId = getOrCreatePlayerId();

  const { data, error } = await supabase.rpc('claim_reward_once', {
    p_player_id: playerId,
    p_claim_key: claimKey,
    p_coins: coins,
    p_stars: stars,
  });

  if (error || !data) {
    console.error('Lỗi claim_reward_once:', error?.message);
    return { claimed: false, already_claimed: false, coins: 0, stars: 0 };
  }

  const result = data as ClaimRewardResult;

  // Đồng bộ lại level & rank lên Supabase và localStorage khi cộng thưởng thành công
  if (result.claimed) {
    const info = getLevelInfo(result.stars);
    result.level = info.level;
    result.rank = info.rank;

    await supabase
      .from('player_profiles')
      .update({
        level: info.level,
        rank: info.rank,
        updated_at: new Date().toISOString(),
      })
      .eq('id', playerId);

    if (typeof window !== 'undefined') {
      const localKey = `profile_${playerId}`;
      const saved = localStorage.getItem(localKey);
      if (saved) {
        const parsed = JSON.parse(saved) as PlayerProfile;
        parsed.coins = result.coins;
        parsed.stars = result.stars;
        parsed.level = info.level;
        parsed.rank = info.rank;
        localStorage.setItem(localKey, JSON.stringify(parsed));
      }
    }
  }

  return result;
}
