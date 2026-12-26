'use client';

import { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Circle, Clock3, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import type { ClueItem } from '@/lib/types';
import type { SurveillanceConfig, SurveillanceFrame } from '@/lib/surveillance';

interface SurveillanceMonitorProps {
  caseId: string;
  config: SurveillanceConfig;
  clues: ClueItem[];
  foundClueIds: string[];
  onCollectClue: (clue: ClueItem) => Promise<void>;
}

export function SurveillanceMonitor({
  caseId,
  config,
  clues,
  foundClueIds,
  onCollectClue,
}: SurveillanceMonitorProps) {
  const cameras = config.cameras;
  const [selectedCameraId, setSelectedCameraId] = useState(
    cameras[0]?.id || ''
  );
  const [frameIndex, setFrameIndex] = useState(0);
  const [capturedFrameId, setCapturedFrameId] = useState('');
  const [playing, setPlaying] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedCamera = cameras.find(({ id }) => id === selectedCameraId) || null;
  const selectedFrame = selectedCamera?.frames[frameIndex] || null;
  const frameClueId = selectedFrame?.clue_id || '';
  const frameClue = clues.find(({ id }) => id === frameClueId) || null;
  const isClueFound = frameClueId ? foundClueIds.includes(frameClueId) : false;

  useEffect(() => {
    if (!playing || !selectedCamera?.is_online || selectedCamera.frames.length < 2) return;
    const timer = window.setInterval(() => {
      setFrameIndex((current) => (current + 1) % selectedCamera.frames.length);
      setCapturedFrameId('');
    }, 1400);
    return () => window.clearInterval(timer);
  }, [playing, selectedCamera]);

  const selectCamera = (cameraId: string) => {
    setSelectedCameraId(cameraId);
    setFrameIndex(0);
    setCapturedFrameId('');
    setPlaying(false);
    setFeedback('');
  };

  const selectFrame = (index: number) => {
    setFrameIndex(index);
    setCapturedFrameId('');
    setFeedback('');
  };

  const handleCollectFrameClue = async () => {
    if (!selectedCamera?.is_online || !frameClue || saving) return;
    if (foundClueIds.includes(frameClue.id)) {
      setFeedback('Manh mối này đã có trong hồ sơ.');
      return;
    }

    setSaving(true);
    setFeedback('');
    try {
      await onCollectClue(frameClue);
      setFeedback(`Đã thu thập “${frameClue.name}” vào hồ sơ vật chứng.`);
    } catch (collectError) {
      setFeedback(
        collectError instanceof Error
          ? `Không thể thu thập vật chứng: ${collectError.message}`
          : 'Không thể thu thập vật chứng. Vui lòng thử lại.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!cameras.length) {
    return (
      <GlassCard className="p-5 text-sm text-slate-300">
        Hồ sơ này chưa có dữ liệu camera. Admin có thể thêm camera trong phần chỉnh sửa vụ án.
      </GlassCard>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-300">
            Trạm giám sát hiện trường
          </p>
          <h1 className="mt-1 text-xl font-black uppercase text-white sm:text-2xl">
            Trích xuất khung hình CCTV
          </h1>
          <p className="mt-1 text-xs text-slate-400">Hồ sơ {caseId} · Chọn camera và rà theo từng mốc thời gian.</p>
        </div>
        <div className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs font-bold text-emerald-200">
          <Circle className="h-2.5 w-2.5 fill-current" />
          Hệ thống giám sát
        </div>
      </header>

      <div className="grid min-w-0 gap-3 xl:grid-cols-[220px_minmax(0,1fr)_260px]">
        <GlassCard className="min-w-0 space-y-2 p-3">
          <h2 className="px-1 pb-1 text-xs font-black uppercase tracking-wide text-slate-200">
            Danh sách camera ({cameras.length})
          </h2>
          {cameras.map((camera) => {
            const active = camera.id === selectedCameraId;
            const thumbnail =
              camera.frames[0]?.image_url || camera.preview_image_url;
            return (
              <button
                key={camera.id}
                type="button"
                onClick={() => selectCamera(camera.id)}
                className={`flex min-h-[76px] w-full items-center gap-3 rounded-lg border p-2 text-left transition ${
                  active
                    ? 'border-cyan-400 bg-cyan-950/50'
                    : 'border-slate-700 bg-slate-950/60 hover:border-slate-500'
                }`}
              >
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded border border-slate-700 bg-slate-900">
                  {thumbnail ? (
                    <img src={thumbnail} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Camera className="h-5 w-5 text-slate-500" />
                    </div>
                  )}
                </div>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-black text-white">{camera.name}</span>
                  <span className="block truncate text-[10px] text-slate-400">{camera.location}</span>
                  <span className={`mt-1 block text-[9px] font-bold uppercase ${camera.is_online ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {camera.is_online ? 'Đang hoạt động' : 'Mất tín hiệu'}
                  </span>
                </span>
              </button>
            );
          })}
        </GlassCard>

        {selectedCamera && selectedFrame && (
          <>
            <div className="min-w-0 space-y-3">
              <div className="relative aspect-video min-h-[220px] overflow-hidden rounded-xl border-2 border-slate-600 bg-slate-950 shadow-xl sm:min-h-[300px]">
                {selectedFrame.image_url || selectedCamera.preview_image_url ? (
                  <img
                    src={selectedFrame.image_url || selectedCamera.preview_image_url}
                    alt={`${selectedCamera.name}: ${selectedFrame.title}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[220px] items-center justify-center bg-slate-900 text-sm text-slate-500">
                    Chưa có ảnh cho khung hình này
                  </div>
                )}
                <div className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 bg-slate-950/75 px-3 py-2 text-[10px] font-mono text-slate-100">
                  <span className="text-rose-300">● REC</span>
                  <span>{selectedCamera.name} · {selectedCamera.location}</span>
                  <span>{selectedFrame.time_label}</span>
                </div>
                <div className="pointer-events-none absolute inset-0 border-[10px] border-white/5" />
                {selectedFrame.clue_id && selectedCamera.is_online && (
                  <button
                    type="button"
                    onClick={() => {
                      setCapturedFrameId(selectedFrame.id);
                      setFeedback('Đã đánh dấu điểm khả nghi. Kiểm tra khung hình rồi thu thập manh mối.');
                    }}
                    style={{
                      left: `${selectedFrame.hotspot_x}%`,
                      top: `${selectedFrame.hotspot_y}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    aria-label={`Điểm khả nghi: ${selectedFrame.title}`}
                    className="absolute z-10 flex min-h-11 items-center gap-2 rounded-lg border border-amber-300 bg-slate-950/85 px-3 py-2 text-left text-[10px] font-black uppercase text-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.35)]"
                  >
                    <span className="h-3 w-3 shrink-0 rounded-full border-2 border-amber-300 bg-amber-400/30" />
                    <span className="max-w-32 truncate">Điểm khả nghi</span>
                  </button>
                )}
                {!selectedCamera.is_online && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 text-sm font-black uppercase text-rose-200">
                    Camera mất tín hiệu
                  </div>
                )}
              </div>

              <GlassCard className="space-y-3 p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-200">
                    {selectedFrame.time_label} · {selectedFrame.title}
                  </div>
                  <span className="text-[10px] text-slate-400">
                    Khung {frameIndex + 1}/{selectedCamera.frames.length}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, selectedCamera.frames.length - 1)}
                  value={frameIndex}
                  onChange={(event) => selectFrame(Number(event.target.value))}
                  aria-label="Tua đến khung hình theo thời gian"
                  disabled={!selectedCamera.is_online || selectedCamera.frames.length < 2}
                  className="w-full accent-cyan-400"
                />
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button type="button" onClick={() => selectFrame(0)} disabled={!selectedCamera.is_online} aria-label="Về đầu timeline" className="min-h-11 min-w-11 rounded-lg border border-slate-700 bg-slate-900 px-3 text-slate-200 disabled:opacity-40">
                    <SkipBack className="mx-auto h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => selectFrame(Math.max(0, frameIndex - 1))} disabled={!selectedCamera.is_online || frameIndex === 0} aria-label="Khung trước" className="min-h-11 min-w-11 rounded-lg border border-slate-700 bg-slate-900 px-3 text-slate-200 disabled:opacity-40">
                    <SkipBack className="mx-auto h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setPlaying((current) => !current)} disabled={!selectedCamera.is_online || selectedCamera.frames.length < 2} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-950/50 px-4 text-xs font-black uppercase text-cyan-100 disabled:opacity-40">
                    {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {playing ? 'Tạm dừng' : 'Phát'}
                  </button>
                  <button type="button" onClick={() => selectFrame(Math.min(selectedCamera.frames.length - 1, frameIndex + 1))} disabled={!selectedCamera.is_online || frameIndex === selectedCamera.frames.length - 1} aria-label="Khung tiếp theo" className="min-h-11 min-w-11 rounded-lg border border-slate-700 bg-slate-900 px-3 text-slate-200 disabled:opacity-40">
                    <SkipForward className="mx-auto h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => selectFrame(selectedCamera.frames.length - 1)} disabled={!selectedCamera.is_online} aria-label="Đến cuối timeline" className="min-h-11 min-w-11 rounded-lg border border-slate-700 bg-slate-900 px-3 text-slate-200 disabled:opacity-40">
                    <SkipForward className="mx-auto h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => { setCapturedFrameId(selectedFrame.id); setFeedback('Đã trích xuất khung hình. Kiểm tra chi tiết rồi thu thập manh mối.'); }} disabled={!selectedCamera.is_online} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-400 px-4 text-xs font-black uppercase text-slate-950 disabled:opacity-40">
                    <Camera className="h-4 w-4" />
                    Trích xuất khung hình
                  </button>
                </div>
                <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-[10px] text-slate-400">
                  <span>{selectedCamera.frames[0]?.time_label}</span>
                  <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />{selectedFrame.time_label}</span>
                  <span>{selectedCamera.frames[selectedCamera.frames.length - 1]?.time_label}</span>
                </div>
              </GlassCard>
            </div>

            <GlassCard className="min-w-0 space-y-3 p-3 sm:p-4">
              <div className="border-b border-slate-700 pb-2">
                <p className="text-[10px] font-black uppercase tracking-wide text-cyan-200">Phân tích khung hình</p>
                <h2 className="mt-1 break-words text-sm font-black text-white">{selectedCamera.name}</h2>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
                <span>{selectedFrame.time_label}</span>
                <span>{selectedCamera.location}</span>
              </div>
              <div>
                <h3 className="text-xs font-bold text-amber-200">{selectedFrame.title}</h3>
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-300">{selectedFrame.description}</p>
              </div>
              <div className="border-t border-slate-800 pt-3">
                <p className="mb-2 text-[10px] text-slate-400">
                  {frameClueId
                    ? `Vật chứng liên kết: ${frameClue?.name || frameClueId}`
                    : 'Khung hình này chưa gắn manh mối.'}
                </p>
                <button
                  type="button"
                  onClick={handleCollectFrameClue}
                  disabled={!capturedFrameId || capturedFrameId !== selectedFrame.id || !frameClue || isClueFound || saving || !selectedCamera.is_online}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-3 py-2 text-xs font-black uppercase text-slate-950 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                >
                  {isClueFound ? <CheckCircle2 className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                  {saving ? 'Đang lưu...' : isClueFound ? 'Đã thu thập vật chứng' : 'Thu thập vật chứng'}
                </button>
                {feedback && <p role="status" className="mt-2 text-xs text-cyan-200">{feedback}</p>}
              </div>
            </GlassCard>
          </>
        )}
      </div>

      {selectedCamera && (
        <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-950/80 p-3">
          <div className="relative flex min-w-max items-center gap-3 pb-1">
            {selectedCamera.frames.map((frame: SurveillanceFrame, index) => (
              <button
                key={frame.id}
                type="button"
                onClick={() => selectFrame(index)}
                className={`min-h-11 min-w-28 rounded-lg border px-3 py-2 text-left text-xs transition ${
                  index === frameIndex
                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                <span className="block font-black">{frame.time_label}</span>
                <span className="mt-1 block max-w-40 truncate text-[10px]">{frame.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
