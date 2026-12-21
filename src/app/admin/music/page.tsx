'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Music2, Save } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  AUDIO_SETTINGS_ID,
  AUDIO_SETTINGS_UPDATED_EVENT,
  DEFAULT_AUDIO_SETTINGS,
  parseAudioSettings,
  type AudioSettings,
} from '@/lib/audio-settings';

function isValidAudioSource(src: string) {
  if (src.startsWith('/') && !src.startsWith('//')) return true;

  try {
    const url = new URL(src);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function AdminMusicPage() {
  const [settings, setSettings] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;

    void supabase
      .from('system_entries')
      .select('title, subtitle, is_active, meta')
      .eq('id', AUDIO_SETTINGS_ID)
      .eq('module_key', 'AUDIO')
      .maybeSingle()
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) {
          setError(`Không tải được cài đặt âm thanh: ${loadError.message}`);
        } else if (data) {
          setSettings(parseAudioSettings(data));
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateSettings = <Key extends keyof AudioSettings>(
    key: Key,
    value: AudioSettings[Key]
  ) => {
    setSettings((current) => ({ ...current, [key]: value }));
    setSaved(false);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSaved(false);

    const src = settings.src.trim();
    if (!isValidAudioSource(src)) {
      setError('Nguồn nhạc phải là link HTTP(S) hoặc đường dẫn nội bộ bắt đầu bằng /.');
      return;
    }
    if (!settings.title.trim()) {
      setError('Vui lòng nhập tên bản nhạc.');
      return;
    }

    setSaving(true);
    const normalizedSettings = { ...settings, src };
    const { error: saveError } = await supabase.from('system_entries').upsert(
      {
        id: AUDIO_SETTINGS_ID,
        module_key: 'AUDIO',
        title: normalizedSettings.title.trim(),
        subtitle: normalizedSettings.artist.trim(),
        description: 'Cấu hình nhạc nền và hiệu ứng âm thanh của trò chơi.',
        image_url: '',
        reward_coins: 0,
        reward_stars: 0,
        price_coins: 0,
        is_active: normalizedSettings.enabled,
        sort_order: 0,
        meta: {
          src: normalizedSettings.src,
          volume: normalizedSettings.volume,
          loop: normalizedSettings.loop,
        },
      },
      { onConflict: 'id' }
    );
    setSaving(false);

    if (saveError) {
      setError(`Lưu cài đặt không thành công: ${saveError.message}`);
      return;
    }

    setSettings(normalizedSettings);
    setSaved(true);
    window.dispatchEvent(
      new CustomEvent(AUDIO_SETTINGS_UPDATED_EVENT, {
        detail: {
          title: normalizedSettings.title,
          subtitle: normalizedSettings.artist,
          is_active: normalizedSettings.enabled,
          meta: {
            src: normalizedSettings.src,
            volume: normalizedSettings.volume,
            loop: normalizedSettings.loop,
          },
        },
      })
    );
  };

  return (
    <main className="min-h-screen bg-[#0b111a] p-4 text-slate-100 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <Link
            href="/admin"
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại Admin CMS
          </Link>
          <div className="flex items-center gap-3">
            <Music2 className="h-6 w-6 text-amber-300" />
            <h1 className="text-2xl font-black uppercase text-white">
              Quản lý âm thanh
            </h1>
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Thay đổi nhạc nền cho người chơi. Bản nhạc mặc định vẫn được dùng nếu chưa lưu cấu hình.
          </p>
        </header>

        <GlassCard className="p-5">
          {loading ? (
            <p className="text-sm text-slate-400">Đang tải cài đặt...</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <label className="flex items-center gap-3 text-sm font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(event) =>
                    updateSettings('enabled', event.target.checked)
                  }
                  className="h-4 w-4 accent-amber-400"
                />
                Bật nhạc nền và hiệu ứng âm thanh trong game
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-semibold text-slate-300">
                  Tên bản nhạc
                  <input
                    value={settings.title}
                    onChange={(event) => updateSettings('title', event.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  />
                </label>
                <label className="space-y-1.5 text-xs font-semibold text-slate-300">
                  Tác giả / nguồn
                  <input
                    value={settings.artist}
                    onChange={(event) => updateSettings('artist', event.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-xs font-semibold text-slate-300">
                Đường dẫn tệp nhạc
                <input
                  value={settings.src}
                  onChange={(event) => updateSettings('src', event.target.value)}
                  required
                  placeholder="https://... hoặc /audio/ten-nhac.mp3"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                />
                <span className="block font-normal text-slate-500">
                  Hỗ trợ URL HTTP(S) hoặc tệp đã có trong thư mục public/audio.
                </span>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                  <label htmlFor="music-volume">Âm lượng nhạc nền</label>
                  <span>{Math.round(settings.volume * 100)}%</span>
                </div>
                <input
                  id="music-volume"
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(settings.volume * 100)}
                  onChange={(event) =>
                    updateSettings('volume', Number(event.target.value) / 100)
                  }
                  className="w-full accent-amber-400"
                />
              </div>

              <label className="flex items-center gap-3 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={settings.loop}
                  onChange={(event) => updateSettings('loop', event.target.checked)}
                  className="h-4 w-4 accent-amber-400"
                />
                Phát lặp lại
              </label>

              {error && (
                <p role="alert" className="text-sm text-rose-300">
                  {error}
                </p>
              )}
              {saved && (
                <p role="status" className="text-sm text-emerald-300">
                  Đã lưu và áp dụng cài đặt âm thanh.
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-400 disabled:cursor-wait disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
              </button>
            </form>
          )}
        </GlassCard>
      </div>
    </main>
  );
}
