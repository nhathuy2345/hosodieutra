export interface SurveillanceFrame {
  id: string;
  time_label: string;
  title: string;
  description: string;
  image_url: string;
  hotspot_x: number;
  hotspot_y: number;
  clue_id: string | null;
}

export interface SurveillanceCamera {
  id: string;
  name: string;
  location: string;
  is_online: boolean;
  preview_image_url: string;
  frames: SurveillanceFrame[];
}

export interface SurveillanceConfig {
  cameras: SurveillanceCamera[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function parseSurveillanceConfig(value: unknown): SurveillanceConfig | null {
  if (
    !isRecord(value) ||
    !Array.isArray(value.cameras) ||
    value.cameras.length === 0 ||
    value.cameras.length > 20
  ) {
    return null;
  }

  const cameraIds = new Set<string>();
  const cameras: SurveillanceCamera[] = [];

  for (const rawCamera of value.cameras) {
    if (
      !isRecord(rawCamera) ||
      !isNonEmptyString(rawCamera.id) ||
      !isNonEmptyString(rawCamera.name) ||
      !isNonEmptyString(rawCamera.location) ||
      typeof rawCamera.is_online !== 'boolean' ||
      typeof rawCamera.preview_image_url !== 'string' ||
      !Array.isArray(rawCamera.frames) ||
      rawCamera.frames.length === 0 ||
      rawCamera.frames.length > 200 ||
      cameraIds.has(rawCamera.id)
    ) {
      return null;
    }

    cameraIds.add(rawCamera.id);
    const frameIds = new Set<string>();
    const frames: SurveillanceFrame[] = [];

    for (const rawFrame of rawCamera.frames) {
      if (
        !isRecord(rawFrame) ||
        !isNonEmptyString(rawFrame.id) ||
        !isNonEmptyString(rawFrame.time_label) ||
        !isNonEmptyString(rawFrame.title) ||
        !isNonEmptyString(rawFrame.description) ||
        typeof rawFrame.image_url !== 'string' ||
        (rawFrame.hotspot_x !== undefined &&
          (typeof rawFrame.hotspot_x !== 'number' ||
            rawFrame.hotspot_x < 0 ||
            rawFrame.hotspot_x > 100)) ||
        (rawFrame.hotspot_y !== undefined &&
          (typeof rawFrame.hotspot_y !== 'number' ||
            rawFrame.hotspot_y < 0 ||
            rawFrame.hotspot_y > 100)) ||
        (rawFrame.clue_id != null && !isNonEmptyString(rawFrame.clue_id)) ||
        frameIds.has(rawFrame.id)
      ) {
        return null;
      }

      frameIds.add(rawFrame.id);
      frames.push({
        id: rawFrame.id,
        time_label: rawFrame.time_label,
        title: rawFrame.title,
        description: rawFrame.description,
        image_url: rawFrame.image_url,
        hotspot_x:
          typeof rawFrame.hotspot_x === 'number' ? rawFrame.hotspot_x : 50,
        hotspot_y:
          typeof rawFrame.hotspot_y === 'number' ? rawFrame.hotspot_y : 50,
        clue_id:
          typeof rawFrame.clue_id === 'string' ? rawFrame.clue_id : null,
      });
    }

    cameras.push({
      id: rawCamera.id,
      name: rawCamera.name,
      location: rawCamera.location,
      is_online: rawCamera.is_online,
      preview_image_url: rawCamera.preview_image_url,
      frames,
    });
  }

  return { cameras };
}
