'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  AUDIO_SETTINGS_ID,
  AUDIO_SETTINGS_UPDATED_EVENT,
  DEFAULT_AUDIO_SETTINGS,
  parseAudioSettings,
  type AudioSettings,
} from '@/lib/audio-settings';

export type SoundEffect = 'click' | 'paper' | 'reveal';

interface AmbientAudioContextValue {
  isPlaying: boolean;
  settings: AudioSettings;
  error: string | null;
  startMusic: () => void;
  toggleMusic: () => void;
  playSoundEffect: (effect: SoundEffect) => void;
}

const AmbientAudioContext = createContext<AmbientAudioContextValue | null>(null);

export function AmbientAudioProvider({ children }: { children: ReactNode }) {
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState(DEFAULT_AUDIO_SETTINGS);
  const audioContextRef = useRef<AudioContext | null>(null);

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
          setError('Không tải được cài đặt âm thanh; đang dùng cấu hình mặc định.');
          return;
        }
        if (data) setSettings(parseAudioSettings(data));
      });

    const handleSettingsUpdated = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      setSettings(parseAudioSettings(event.detail));
      setError(null);
    };
    window.addEventListener(AUDIO_SETTINGS_UPDATED_EVENT, handleSettingsUpdated);

    return () => {
      active = false;
      window.removeEventListener(
        AUDIO_SETTINGS_UPDATED_EVENT,
        handleSettingsUpdated
      );
    };
  }, []);

  useEffect(() => {
    if (!audioElement) return;
    audioElement.volume = settings.volume;
    if (!settings.enabled && !audioElement.paused) audioElement.pause();
  }, [audioElement, settings]);

  const startMusic = useCallback(() => {
    if (!audioElement || !settings.enabled) return;

    audioElement.volume = settings.volume;
    setError(null);
    void audioElement.play().catch(() => {
      setIsPlaying(false);
      setError('Không thể phát nhạc nền. Hãy thử bật lại sau.');
    });
  }, [audioElement, settings]);

  const toggleMusic = useCallback(() => {
    if (!audioElement || !settings.enabled) return;

    if (audioElement.paused) {
      startMusic();
      return;
    }

    audioElement.pause();
    setError(null);
  }, [audioElement, settings.enabled, startMusic]);

  const playSoundEffect = useCallback((effect: SoundEffect) => {
    if (!isPlaying || !settings.enabled) return;

    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) {
      setError('Trình duyệt không hỗ trợ hiệu ứng âm thanh.');
      return;
    }

    let context = audioContextRef.current;
    if (!context || context.state === 'closed') {
      context = new AudioContextConstructor();
      audioContextRef.current = context;
    }

    if (context.state === 'suspended') {
      void context.resume().catch(() => {
        setError('Không thể phát hiệu ứng âm thanh. Hãy thử bật lại sau.');
      });
    }

    const now = context.currentTime;
    const playTone = (
      frequency: number,
      duration: number,
      volume: number,
      type: OscillatorType,
      delay = 0,
      endFrequency = frequency
    ) => {
      const startAt = now + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, startAt);
      if (endFrequency !== frequency) {
        oscillator.frequency.exponentialRampToValueAtTime(
          endFrequency,
          startAt + duration
        );
      }
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(startAt);
      oscillator.stop(startAt + duration);
    };

    if (effect === 'click') {
      playTone(1250, 0.045, 0.035, 'triangle');
      return;
    }

    if (effect === 'paper') {
      const duration = 0.18;
      const buffer = context.createBuffer(
        1,
        Math.ceil(context.sampleRate * duration),
        context.sampleRate
      );
      const samples = buffer.getChannelData(0);
      for (let index = 0; index < samples.length; index += 1) {
        samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length);
      }

      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.07, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(context.destination);
      source.onended = () => {
        source.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
      source.start(now);
      source.stop(now + duration);
      return;
    }

    playTone(72, 0.55, 0.12, 'sine', 0, 44);
    playTone(659, 0.72, 0.045, 'sine', 0.035);
    playTone(880, 0.8, 0.03, 'sine', 0.1);
  }, [isPlaying, settings.enabled]);

  return (
    <AmbientAudioContext.Provider
      value={{
        isPlaying,
        settings,
        error,
        startMusic,
        toggleMusic,
        playSoundEffect,
      }}
    >
      <audio
        ref={setAudioElement}
        src={settings.src}
        loop={settings.loop}
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={() => {
          setIsPlaying(false);
          setError('Không thể tải nhạc nền. Hãy thử lại sau.');
        }}
      />
      {children}
    </AmbientAudioContext.Provider>
  );
}

export function useAmbientAudio() {
  const context = useContext(AmbientAudioContext);
  if (!context) {
    throw new Error('useAmbientAudio must be used within AmbientAudioProvider');
  }
  return context;
}

export function AudioToggle() {
  const { isPlaying, settings, error, toggleMusic } = useAmbientAudio();
  const sourceTitle = `${settings.title} — ${settings.artist}`;
  const label = !settings.enabled
    ? 'Nhạc nền đang tắt bởi quản trị viên'
    : isPlaying
      ? `Tắt âm thanh (${sourceTitle})`
      : `Bật âm thanh (${sourceTitle})`;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggleMusic}
        disabled={!settings.enabled}
        aria-label={label}
        aria-pressed={isPlaying}
        title={label}
        className="inline-flex h-9 w-9 items-center justify-center border border-slate-700/80 bg-slate-900/80 text-slate-300 transition hover:border-amber-300/60 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPlaying ? (
          <Volume2 className="h-4 w-4" aria-hidden="true" />
        ) : (
          <VolumeX className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
      {error && (
        <span role="alert" className="max-w-40 text-[10px] leading-4 text-rose-300">
          {error}
        </span>
      )}
    </div>
  );
}
