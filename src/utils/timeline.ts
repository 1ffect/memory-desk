import * as THREE from 'three';
import type { SeasonId } from '../data/desk2026';

export type DurationPreset = 30 | 45 | 65;
export type SeasonOverride = 'auto' | SeasonId;

export type StationId =
  | 'intro'
  | 'wall'
  | 'album'
  | 'travel'
  | 'monitor'
  | 'vinyl'
  | 'gashapon'
  | 'calendar'
  | 'finale';

export interface CameraKeyframe {
  t: number;
  pos: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export interface StationJumpMeta {
  id: StationId;
  label: string;
  progress: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export const COVER_FRAME_PROGRESS = 0.968;

/**
 * Curated one-take spline keyframes.
 * Offsets lookAt targets left/right of each focal object so the hero lands near the 1/3 rule-of-thirds line,
 * leaving breathing room on the opposite third for cinematic subtitles.
 */
export const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  // 0.00 - 0.072: Opening establishing crane glide (immediately moving at t=0, zero black frame)
  { t: 0.0, pos: [0.34, 2.24, 3.68], target: [-0.08, 0.56, -0.25], fov: 39 },
  { t: 0.068, pos: [0.06, 1.56, 2.52], target: [0.04, 0.72, -0.45], fov: 38 },

  // 0.072 - 0.225: Stop 1 · Corkboard Photo Wall (Spring) — wall fills right/center, subtitle on left
  { t: 0.105, pos: [-0.46, 1.28, 0.88], target: [0.06, 1.18, -0.95], fov: 36 },
  { t: 0.165, pos: [0.36, 1.22, 0.78], target: [0.76, 1.16, -0.95], fov: 35 },
  { t: 0.222, pos: [1.06, 1.16, 0.84], target: [1.34, 1.12, -0.95], fov: 35 },

  // 0.225 - 0.395: Stop 2 · Open Flipping Album & Steaming Coffee (Summer) — album left/center, subtitle right
  { t: 0.265, pos: [0.04, 1.06, 1.26], target: [0.08, 0.06, 0.24], fov: 35 },
  { t: 0.335, pos: [-0.14, 0.94, 1.08], target: [0.16, 0.04, 0.24], fov: 34 },
  { t: 0.392, pos: [-0.24, 0.88, 1.14], target: [0.12, 0.06, 0.26], fov: 34 },

  // 0.395 - 0.545: Stop 3 · Ticket Tin Box & Mini Rotating Globe (Summer -> Autumn) — objects left, subtitle right
  { t: 0.435, pos: [-0.42, 0.72, 1.46], target: [-0.94, 0.24, 0.22], fov: 35 },
  { t: 0.495, pos: [-0.62, 0.62, 1.28], target: [-0.92, 0.23, 0.2], fov: 34 },
  { t: 0.542, pos: [-0.52, 0.64, 1.32], target: [-0.84, 0.24, 0.16], fov: 35 },

  // 0.545 - 0.675: Stop 4 · Retro Monitor & 2026 Data Dashboard (Autumn) — monitor right, subtitle left
  { t: 0.582, pos: [0.02, 0.64, 0.96], target: [0.46, 0.44, -0.42], fov: 34 },
  { t: 0.642, pos: [0.16, 0.56, 0.74], target: [0.52, 0.44, -0.44], fov: 33 },
  { t: 0.674, pos: [0.34, 0.58, 0.88], target: [0.68, 0.4, -0.35], fov: 34 },

  // 0.675 - 0.752: Stop 5a · Retro Vinyl Record Player (Autumn) — turntable right, song subtitle left
  { t: 0.704, pos: [0.78, 0.68, 1.44], target: [1.46, 0.16, 0.62], fov: 34 },
  { t: 0.748, pos: [0.92, 0.6, 1.32], target: [1.48, 0.15, 0.58], fov: 34 },

  // 0.752 - 0.836: Stop 5b · Mini Gashapon Machine (Autumn -> Winter) — gashapon right, highlight/regret left
  { t: 0.778, pos: [0.54, 0.54, 0.96], target: [1.26, 0.28, -0.18], fov: 34 },
  { t: 0.828, pos: [0.68, 0.46, 0.78], target: [1.28, 0.26, -0.18], fov: 33 },

  // 0.832 - 0.884: Stop 6 · Mechanical Flip Calendar 2026 -> 2027 (Winter night window behind)
  { t: 0.848, pos: [-0.36, 0.42, 0.66], target: [-0.94, 0.16, -0.32], fov: 33 },
  { t: 0.882, pos: [-0.44, 0.37, 0.57], target: [-0.95, 0.15, -0.32], fov: 32 },

  // 0.882 - 1.00: Finale · Unhurried, gradual pull-back to full warm desk + winter sky 3D fireworks
  { t: 0.924, pos: [-0.20, 0.88, 1.72], target: [-0.52, 0.44, -0.40], fov: 35 },
  { t: 0.966, pos: [0.08, 1.44, 3.04], target: [-0.22, 0.66, -0.45], fov: 38 },
  { t: 1.0, pos: [0.15, 1.51, 3.24], target: [-0.2, 0.69, -0.45], fov: 38 },
];

export const STATION_JUMPS: StationJumpMeta[] = [
  { id: 'intro', label: '开场全景', progress: 0.0, cameraPos: [0.34, 2.24, 3.68], cameraTarget: [-0.08, 0.56, -0.25] },
  { id: 'wall', label: '照片墙', progress: 0.155, cameraPos: [0.36, 1.22, 0.78], cameraTarget: [0.76, 1.16, -0.95] },
  { id: 'album', label: '实体相册', progress: 0.33, cameraPos: [-0.14, 0.94, 1.08], cameraTarget: [0.16, 0.04, 0.24] },
  { id: 'travel', label: '票根地球仪', progress: 0.495, cameraPos: [-0.62, 0.62, 1.28], cameraTarget: [-0.92, 0.23, 0.2] },
  { id: 'monitor', label: '复古电脑', progress: 0.635, cameraPos: [0.16, 0.56, 0.74], cameraTarget: [0.52, 0.44, -0.44] },
  { id: 'vinyl', label: '黑胶唱机', progress: 0.725, cameraPos: [0.86, 0.63, 1.37], cameraTarget: [1.47, 0.16, 0.6] },
  { id: 'gashapon', label: '扭蛋机', progress: 0.808, cameraPos: [0.64, 0.48, 0.82], cameraTarget: [1.28, 0.26, -0.18] },
  { id: 'calendar', label: '2027台历', progress: 0.875, cameraPos: [-0.44, 0.37, 0.57], cameraTarget: [-0.95, 0.15, -0.32] },
  { id: 'finale', label: '跨年烟花', progress: COVER_FRAME_PROGRESS, cameraPos: [0.12, 1.48, 3.16], cameraTarget: [-0.22, 0.68, -0.45] },
];

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Catmull-Rom interpolation across non-uniform timeline keyframes for ultra-silky cinematography */
export function sampleCameraPose(progress: number): {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
} {
  const p = clamp01(progress);
  const kfs = CAMERA_KEYFRAMES;

  let i1 = 0;
  for (let i = 0; i < kfs.length - 1; i++) {
    if (p >= kfs[i].t && p <= kfs[i + 1].t) {
      i1 = i;
      break;
    }
  }
  if (p >= kfs[kfs.length - 1].t) {
    i1 = kfs.length - 2;
  }

  const i0 = Math.max(0, i1 - 1);
  const i2 = Math.min(kfs.length - 1, i1 + 1);
  const i3 = Math.min(kfs.length - 1, i1 + 2);

  const span = Math.max(1e-5, kfs[i2].t - kfs[i1].t);
  const localT = clamp01((p - kfs[i1].t) / span);
  // Subtle S-curve ease within transitions while keeping momentum across stations
  const u = localT * localT * (3 - 2 * localT);
  const t = localT * 0.45 + u * 0.55;

  const catmull = (v0: number, v1: number, v2: number, v3: number, s: number) => {
    const s2 = s * s;
    const s3 = s2 * s;
    return (
      0.5 *
      (2 * v1 +
        (-v0 + v2) * s +
        (2 * v0 - 5 * v1 + 4 * v2 - v3) * s2 +
        (-v0 + 3 * v1 - 3 * v2 + v3) * s3)
    );
  };

  const p0 = kfs[i0].pos;
  const p1 = kfs[i1].pos;
  const p2 = kfs[i2].pos;
  const p3 = kfs[i3].pos;

  const t0 = kfs[i0].target;
  const t1 = kfs[i1].target;
  const t2 = kfs[i2].target;
  const t3 = kfs[i3].target;

  const position = new THREE.Vector3(
    catmull(p0[0], p1[0], p2[0], p3[0], t),
    catmull(p0[1], p1[1], p2[1], p3[1], t),
    catmull(p0[2], p1[2], p2[2], p3[2], t),
  );

  const target = new THREE.Vector3(
    catmull(t0[0], t1[0], t2[0], t3[0], t),
    catmull(t0[1], t1[1], t2[1], t3[1], t),
    catmull(t0[2], t1[2], t2[2], t3[2], t),
  );

  const fov1 = kfs[i1].fov ?? 36;
  const fov2 = kfs[i2].fov ?? 36;
  const fov = THREE.MathUtils.lerp(fov1, fov2, u);

  return { position, target, fov };
}

export function getActiveStation(progress: number): StationId {
  if (progress < 0.072) return 'intro';
  if (progress < 0.228) return 'wall';
  if (progress < 0.398) return 'album';
  if (progress < 0.548) return 'travel';
  if (progress < 0.678) return 'monitor';
  if (progress < 0.752) return 'vinyl';
  if (progress < 0.836) return 'gashapon';
  if (progress < 0.908) return 'calendar';
  return 'finale';
}

export interface SeasonWeights {
  spring: number;
  summer: number;
  autumn: number;
  winter: number;
}

export function getSeasonWeights(progress: number, override: SeasonOverride): SeasonWeights {
  if (override !== 'auto') {
    return {
      spring: override === 'spring' ? 1 : 0,
      summer: override === 'summer' ? 1 : 0,
      autumn: override === 'autumn' ? 1 : 0,
      winter: override === 'winter' ? 1 : 0,
    };
  }

  const spToSu = smoothstep(0.21, 0.28, progress);
  const suToAu = smoothstep(0.47, 0.55, progress);
  const auToWi = smoothstep(0.75, 0.83, progress);

  const spring = 1 - spToSu;
  const summer = spToSu * (1 - suToAu);
  const autumn = suToAu * (1 - auToWi);
  const winter = auToWi;

  return { spring, summer, autumn, winter };
}

/** Envelope 0..1 for fading a caption in smoothly and fading out before cut */
export function getWindowOpacity(progress: number, start: number, end: number, fade = 0.02): number {
  if (progress < start || progress > end) return 0;
  const fadeIn = smoothstep(start, start + fade, progress);
  const fadeOut = 1 - smoothstep(end - fade, end, progress);
  return clamp01(fadeIn * fadeOut);
}

/** Deterministic animation drivers derived from timeline progress */
export function getStoryBeats(progress: number) {
  // Album turns 7 pages continuously across Stop 2 (0.24 .. 0.39)
  const albumTurnProgress = clamp01((progress - 0.24) / 0.145);

  // Ticket box & postcards fan-out peaks across Stop 3 (0.405 .. 0.545)
  const ticketFanIn = smoothstep(0.4, 0.455, progress);
  const ticketFanOut = 1 - smoothstep(0.535, 0.585, progress);
  const ticketFanAmount = clamp01(ticketFanIn * ticketFanOut);

  // Gashapon crank turns & glowing capsule drops across Stop 5b (0.758 .. 0.835)
  const gashaponCrank = smoothstep(0.755, 0.79, progress);
  const gashaponDrop = smoothstep(0.778, 0.806, progress);
  const gashaponGlow = smoothstep(0.79, 0.812, progress) * (1 - smoothstep(0.842, 0.87, progress));

  // Mechanical flip calendar crisply flips 2026 -> 2027 around 0.848 .. 0.872
  const calendarFlip = smoothstep(0.848, 0.872, progress);

  // Winter fireworks begin rising gently right as the camera pulls back (progress >= 0.878)
  const fireworksIntensity = smoothstep(0.878, 0.916, progress);

  return {
    albumTurnProgress,
    ticketFanAmount,
    gashaponCrank,
    gashaponDrop,
    gashaponGlow,
    calendarFlip,
    fireworksIntensity,
  };
}
