import { CaseStatus, ClueLinkItem, LocationItem, PlayerProgress } from './types';

interface OrderedClue {
  id: string;
  hotspot_x?: number | null;
  hotspot_y?: number | null;
}

/**
 * Sắp xếp manh mối theo vị trí trên hiện trường: từ trên xuống dưới,
 * sau đó từ trái sang phải. Thứ tự này được dùng thống nhất trên toàn bộ game.
 */
export function getOrderedClues<T extends OrderedClue>(clues: T[]): T[] {
  return [...clues].sort((a, b) => {
    const yDiff = (a.hotspot_y ?? 0) - (b.hotspot_y ?? 0);
    if (yDiff !== 0) return yDiff;
    const xDiff = (a.hotspot_x ?? 0) - (b.hotspot_x ?? 0);
    if (xDiff !== 0) return xDiff;
    return a.id.localeCompare(b.id);
  });
}

export function getClueNumber<T extends OrderedClue>(clues: T[], clueId: string): number {
  const index = getOrderedClues(clues).findIndex((clue) => clue.id === clueId);
  return index >= 0 ? index + 1 : 0;
}

/**
 * Tính % tiến độ hoàn thành một vụ án dựa trên:
 * - Vật chứng đã tìm thấy (40%)
 * - Cặp dây đỏ đã nối đúng (25%)
 * - Hoàn thành phòng pháp y (15%)
 * - Mức độ căng thẳng khi thẩm vấn >= 80% (10%)
 * - Đã phá án ở màn tái hiện (10%)
 */
export function calculateCaseProgress(
  progress: PlayerProgress | null,
  totalClues: number,
  totalLinks: number
): number {
  if (!progress) return 0;
  if (progress.is_solved) return 100;

  let percent = 0;

  if (totalClues > 0) {
    percent += Math.min(1, progress.found_clues.length / totalClues) * 40;
  }
  if (totalLinks > 0) {
    percent += Math.min(1, progress.linked_pairs.length / totalLinks) * 25;
  }
  if (progress.forensic_done) {
    percent += 15;
  }
  if (progress.suspect_stress >= 80) {
    percent += 10;
  }

  return Math.round(percent);
}

/**
 * Kiểm tra người chơi đã đủ điều kiện mở khóa 1 địa điểm trên bản đồ chưa
 */
export function isLocationUnlocked(
  location: LocationItem,
  foundClues: string[]
): boolean {
  if (!location.unlock_clue_id) return true;
  return foundClues.includes(location.unlock_clue_id);
}

/**
 * Kiểm tra 2 thẻ vật chứng được nối có đúng trong bảng clue_links không
 */
export function findMatchingLink(
  clueA: string,
  clueB: string,
  validLinks: ClueLinkItem[]
): ClueLinkItem | undefined {
  return validLinks.find(
    (link) =>
      (link.from_clue_id === clueA && link.to_clue_id === clueB) ||
      (link.from_clue_id === clueB && link.to_clue_id === clueA)
  );
}

/**
 * Trả về nhãn tiếng Việt & màu sắc cho trạng thái vụ án ở trang Admin CMS
 */
export function getStatusBadge(status: CaseStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'PUBLISHED':
      return {
        label: 'ĐÃ PHÁT HÀNH',
        className: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
      };
    case 'TESTING':
      return {
        label: 'ĐANG KIỂM THỬ',
        className: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
      };
    case 'SCHEDULED':
      return {
        label: 'ĐÃ LÊN LỊCH',
        className: 'bg-sky-500/20 text-sky-400 border-sky-500/40',
      };
    case 'DRAFT':
    default:
      return {
        label: 'BẢN NHÁP',
        className: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
      };
  }
}
