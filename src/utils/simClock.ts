/**
 * Shared simulation clock that seamlessly switches from real-time RAF clock
 * to strict frame-stepped deterministic time (1/fps per frame) during offline MP4 rendering.
 * Prevents particles, fireworks, vinyl spin, globe spin, and steam from speeding up when export FPS < 60.
 */
export const simClock = {
  offlineActive: false,
  time: 0,
  delta: 1 / 60,
};

export function getSimTime(fallbackElapsed: number): number {
  return simClock.offlineActive ? simClock.time : fallbackElapsed;
}

export function getSimDelta(fallbackDelta: number): number {
  return simClock.offlineActive ? simClock.delta : Math.min(fallbackDelta, 0.05);
}
