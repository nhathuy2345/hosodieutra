'use client';

import { Plus, Trash2 } from 'lucide-react';
import type {
  SurveillanceCamera,
  SurveillanceConfig,
  SurveillanceFrame,
} from '@/lib/surveillance';

interface ClueOption {
  id: string;
  name: string;
}

interface SurveillanceConfigEditorProps {
  config: SurveillanceConfig | null;
  clues: ClueOption[];
  onChange: (config: SurveillanceConfig | null) => void;
}

function createFrame(id: string): SurveillanceFrame {
  return {
    id,
    time_label: '22:45:00',
    title: 'Khung hình mới',
    description: '',
    image_url: '',
    hotspot_x: 50,
    hotspot_y: 50,
    clue_id: null,
  };
}

function createCamera(index: number, id: string): SurveillanceCamera {
  return {
    id,
    name: `CAM-${String(index + 1).padStart(2, '0')}`,
    location: '',
    is_online: true,
    preview_image_url: '',
    frames: [createFrame('frame-1')],
  };
}

export function SurveillanceConfigEditor({
  config,
  clues,
  onChange,
}: SurveillanceConfigEditorProps) {
  const cameras = config?.cameras ?? [];
  const nextId = (prefix: string, existingIds: string[]) => {
    let index = 1;
    while (existingIds.includes(`${prefix}-${index}`)) index += 1;
    return `${prefix}-${index}`;
  };

  const updateCamera = (
    cameraIndex: number,
    update: (camera: SurveillanceCamera) => SurveillanceCamera
  ) => {
    onChange({
      cameras: cameras.map((camera, index) =>
        index === cameraIndex ? update(camera) : camera
      ),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black uppercase text-cyan-200">
            Giám sát CCTV
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Thêm camera, khung hình theo thời gian và manh mối người chơi có thể thu thập.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onChange({
              cameras: [
                ...cameras,
                createCamera(
                  cameras.length + 1,
                  nextId('camera', cameras.map(({ id }) => id))
                ),
              ],
            })
          }
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-900/60"
        >
          <Plus className="h-4 w-4" />
          Thêm camera
        </button>
      </div>

      {cameras.length === 0 ? (
        <p className="rounded-lg border border-slate-700 bg-slate-950/60 p-3 text-xs text-slate-400">
          Vụ án này chưa có camera. Thêm camera để bật màn trích xuất khung hình trong game.
        </p>
      ) : (
        cameras.map((camera, cameraIndex) => (
          <section
            key={`${camera.id}-${cameraIndex}`}
            className="space-y-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3 sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-black uppercase tracking-wide text-cyan-100">
                Camera {cameraIndex + 1}
              </h4>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    cameras: cameras.filter((_, index) => index !== cameraIndex),
                  })
                }
                aria-label={`Xóa camera ${camera.name}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-950/50"
              >
                <Trash2 className="h-4 w-4" />
                Xóa camera
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs text-slate-300">
                Mã camera
                <input
                  value={camera.id}
                  onChange={(event) =>
                    updateCamera(cameraIndex, (item) => ({
                      ...item,
                      id: event.target.value,
                    }))
                  }
                  className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-300">
                Tên hiển thị
                <input
                  value={camera.name}
                  onChange={(event) =>
                    updateCamera(cameraIndex, (item) => ({
                      ...item,
                      name: event.target.value,
                    }))
                  }
                  placeholder="CAM-01"
                  className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-300">
                Vị trí camera
                <input
                  value={camera.location}
                  onChange={(event) =>
                    updateCamera(cameraIndex, (item) => ({
                      ...item,
                      location: event.target.value,
                    }))
                  }
                  placeholder="Hành lang phòng thu"
                  className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-300">
                Trạng thái
                <select
                  value={camera.is_online ? 'online' : 'offline'}
                  onChange={(event) =>
                    updateCamera(cameraIndex, (item) => ({
                      ...item,
                      is_online: event.target.value === 'online',
                    }))
                  }
                  className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                >
                  <option value="online">Đang hoạt động</option>
                  <option value="offline">Mất tín hiệu</option>
                </select>
              </label>
              <label className="space-y-1 text-xs text-slate-300 sm:col-span-2">
                Ảnh xem trước camera (URL)
                <input
                  value={camera.preview_image_url}
                  onChange={(event) =>
                    updateCamera(cameraIndex, (item) => ({
                      ...item,
                      preview_image_url: event.target.value,
                    }))
                  }
                  placeholder="/images/cctv/cam-01.jpg hoặc https://..."
                  className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                />
              </label>
            </div>

            <div className="space-y-3 border-t border-slate-800 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="text-xs font-bold text-amber-200">
                  Khung hình và mốc thời gian ({camera.frames.length})
                </h5>
                <button
                  type="button"
                  onClick={() =>
                    updateCamera(cameraIndex, (item) => ({
                      ...item,
                      frames: [
                        ...item.frames,
                        createFrame(
                          nextId(
                            'frame',
                            item.frames.map(({ id }) => id)
                          )
                        ),
                      ],
                    }))
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-amber-500/30 px-3 py-2 text-xs font-bold text-amber-100 hover:bg-amber-950/40"
                >
                  <Plus className="h-4 w-4" />
                  Thêm khung hình
                </button>
              </div>
              {camera.frames.map((frame, frameIndex) => (
                <div
                  key={`${frame.id}-${frameIndex}`}
                  className="grid gap-3 rounded-lg border border-slate-800 bg-slate-900/70 p-3 sm:grid-cols-2"
                >
                  <label className="space-y-1 text-xs text-slate-300">
                    Mã khung hình
                    <input
                      value={frame.id}
                      onChange={(event) =>
                        updateCamera(cameraIndex, (item) => ({
                          ...item,
                          frames: item.frames.map((current, index) =>
                            index === frameIndex
                              ? { ...current, id: event.target.value }
                              : current
                          ),
                        }))
                      }
                      className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-300">
                    Thời gian
                    <input
                      value={frame.time_label}
                      onChange={(event) =>
                        updateCamera(cameraIndex, (item) => ({
                          ...item,
                          frames: item.frames.map((current, index) =>
                            index === frameIndex
                              ? { ...current, time_label: event.target.value }
                              : current
                          ),
                        }))
                      }
                      placeholder="22:45:12"
                      className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-300">
                    Tiêu đề sự kiện
                    <input
                      value={frame.title}
                      onChange={(event) =>
                        updateCamera(cameraIndex, (item) => ({
                          ...item,
                          frames: item.frames.map((current, index) =>
                            index === frameIndex
                              ? { ...current, title: event.target.value }
                              : current
                          ),
                        }))
                      }
                      className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-300">
                    Ảnh khung hình (URL)
                    <input
                      value={frame.image_url}
                      onChange={(event) =>
                        updateCamera(cameraIndex, (item) => ({
                          ...item,
                          frames: item.frames.map((current, index) =>
                            index === frameIndex
                              ? { ...current, image_url: event.target.value }
                              : current
                          ),
                        }))
                      }
                      placeholder="/images/cctv/frame-01.jpg hoặc https://..."
                      className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-300">
                    Điểm khả nghi X (%)
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={frame.hotspot_x}
                      onChange={(event) =>
                        updateCamera(cameraIndex, (item) => ({
                          ...item,
                          frames: item.frames.map((current, index) =>
                            index === frameIndex
                              ? { ...current, hotspot_x: Number(event.target.value) }
                              : current
                          ),
                        }))
                      }
                      className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-300">
                    Điểm khả nghi Y (%)
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={frame.hotspot_y}
                      onChange={(event) =>
                        updateCamera(cameraIndex, (item) => ({
                          ...item,
                          frames: item.frames.map((current, index) =>
                            index === frameIndex
                              ? { ...current, hotspot_y: Number(event.target.value) }
                              : current
                          ),
                        }))
                      }
                      className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-300 sm:col-span-2">
                    Mô tả phát hiện
                    <textarea
                      rows={2}
                      value={frame.description}
                      onChange={(event) =>
                        updateCamera(cameraIndex, (item) => ({
                          ...item,
                          frames: item.frames.map((current, index) =>
                            index === frameIndex
                              ? { ...current, description: event.target.value }
                              : current
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-300 sm:col-span-2">
                    Manh mối được mở khi trích xuất
                    <select
                      value={frame.clue_id || ''}
                      onChange={(event) =>
                        updateCamera(cameraIndex, (item) => ({
                          ...item,
                          frames: item.frames.map((current, index) =>
                            index === frameIndex
                              ? { ...current, clue_id: event.target.value || null }
                              : current
                          ),
                        }))
                      }
                      className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    >
                      <option value="">Không gắn manh mối</option>
                      {clues.map((clue) => (
                        <option key={clue.id} value={clue.id}>
                          {clue.name} ({clue.id})
                        </option>
                      ))}
                    </select>
                  </label>
                  {camera.frames.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCamera(cameraIndex, (item) => ({
                          ...item,
                          frames: item.frames.filter(
                            (_, index) => index !== frameIndex
                          ),
                        }))
                      }
                      className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Xóa khung hình
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
