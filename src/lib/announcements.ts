export type AnnouncementType = 'update' | 'event' | 'maintenance';

export interface Announcement {
  id: string;
  title: string;
  message: string;
  type: AnnouncementType;
  is_published: boolean;
  starts_at: string;
  ends_at: string | null;
  created_at: string;
}

export type PublicAnnouncement = Pick<
  Announcement,
  'id' | 'title' | 'message' | 'type' | 'starts_at' | 'ends_at'
>;

export const ANNOUNCEMENT_TYPE_LABELS: Record<AnnouncementType, string> = {
  update: 'Cập nhật game',
  event: 'Sự kiện',
  maintenance: 'Bảo trì',
};
