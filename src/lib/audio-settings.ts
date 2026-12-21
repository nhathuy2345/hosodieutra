export const AUDIO_SETTINGS_ID = 'audio_background_music';
export const AUDIO_SETTINGS_UPDATED_EVENT = 'audio-settings-updated';

export interface AudioSettings {
  title: string;
  artist: string;
  src: string;
  volume: number;
  loop: boolean;
  enabled: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  title: 'Suspense Dark Ambient',
  artist: 'Defekt_Maschine — Pixabay',
  src: '/audio/ambient-suspense-dark-ambient.mp3',
  volume: 0.2,
  loop: true,
  enabled: true,
};

interface AudioSettingsRecord {
  title?: unknown;
  subtitle?: unknown;
  is_active?: unknown;
  meta?: unknown;
}

export function parseAudioSettings(record: AudioSettingsRecord | null): AudioSettings {
  const meta =
    record?.meta && typeof record.meta === 'object' && !Array.isArray(record.meta)
      ? (record.meta as Record<string, unknown>)
      : {};
  const volume =
    typeof meta.volume === 'number' && Number.isFinite(meta.volume)
      ? Math.min(1, Math.max(0, meta.volume))
      : DEFAULT_AUDIO_SETTINGS.volume;

  return {
    title:
      typeof record?.title === 'string' && record.title.trim()
        ? record.title.trim()
        : DEFAULT_AUDIO_SETTINGS.title,
    artist:
      typeof record?.subtitle === 'string' && record.subtitle.trim()
        ? record.subtitle.trim()
        : DEFAULT_AUDIO_SETTINGS.artist,
    src:
      typeof meta.src === 'string' && meta.src.trim()
        ? meta.src.trim()
        : DEFAULT_AUDIO_SETTINGS.src,
    volume,
    loop:
      typeof meta.loop === 'boolean' ? meta.loop : DEFAULT_AUDIO_SETTINGS.loop,
    enabled:
      typeof record?.is_active === 'boolean'
        ? record.is_active
        : DEFAULT_AUDIO_SETTINGS.enabled,
  };
}
