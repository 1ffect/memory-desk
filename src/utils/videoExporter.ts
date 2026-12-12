import { drawCinemaOverlayOnCanvas, type OverlayRenderState } from './overlayCanvasRenderer';
import { simClock } from './simClock';

function drawCoverFit(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  targetW: number,
  targetH: number,
) {
  const sw = source.width || targetW;
  const sh = source.height || targetH;
  const srcAspect = sw / sh;
  const dstAspect = targetW / targetH;

  let sx = 0;
  let sy = 0;
  let sWidth = sw;
  let sHeight = sh;

  if (srcAspect > dstAspect) {
    sWidth = sh * dstAspect;
    sx = (sw - sWidth) / 2;
  } else if (srcAspect < dstAspect) {
    sHeight = sw / dstAspect;
    sy = (sh - sHeight) / 2;
  }

  ctx.drawImage(source, sx, sy, sWidth, sHeight, 0, 0, targetW, targetH);
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

function waitAnimationFrames(count = 1): Promise<void> {
  return new Promise((resolve) => {
    let left = count;
    const step = () => {
      left -= 1;
      if (left <= 0) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/**
 * Export a crisp 1920×1080 PNG cover image compositing WebGL + typography + optional 2.35:1 bars.
 * In local dev server, also writes directly to `exports/memory-desk-2026-cover.png`.
 */
export async function exportCoverPng(
  webglCanvas: HTMLCanvasElement,
  overlayState: OverlayRenderState,
  options: { triggerBrowserDownload?: boolean; filename?: string } = {},
): Promise<string | null> {
  const { triggerBrowserDownload = true, filename = 'memory-desk-2026-cover.png' } = options;
  const outW = 1920;
  const outH = 1080;
  const offscreen = document.createElement('canvas');
  offscreen.width = outW;
  offscreen.height = outH;
  const ctx = offscreen.getContext('2d')!;

  await waitAnimationFrames(1);
  ctx.fillStyle = '#050508';
  ctx.fillRect(0, 0, outW, outH);
  drawCoverFit(ctx, webglCanvas, outW, outH);
  drawCinemaOverlayOnCanvas(ctx, outW, outH, { ...overlayState, isCoverShot: true });

  const blob = await canvasToBlob(offscreen, 'image/png');
  if (!blob) return null;

  let savedDiskPath: string | null = null;
  if (import.meta.env.DEV) {
    try {
      const res = await fetch('/@png-export/save', {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: blob,
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; outPath?: string };
        if (data.ok && data.outPath) savedDiskPath = data.outPath;
      }
    } catch {
      // Ignore if static hosting
    }
  }

  if (triggerBrowserDownload) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  return savedDiskPath;
}

/**
 * Frame-Exact 1080p60 H.264 MP4 Offline Renderer (powered by local Vite + FFmpeg pipe).
 * Zero dropped frames regardless of GPU speed: advances 1/60s per frame in lockstep!
 */
export class OfflineMp4Exporter {
  private aborted = false;

  static async isAvailable(): Promise<boolean> {
    if (!import.meta.env.DEV) return false;
    try {
      const res = await fetch('/@mp4-export/status', { cache: 'no-store' });
      if (!res.ok) return false;
      const json = (await res.json()) as { available?: boolean };
      return Boolean(json.available);
    } catch {
      return false;
    }
  }

  async run(params: {
    webglCanvas: HTMLCanvasElement;
    durationSec: number;
    fps?: number;
    filename?: string;
    includeBgm?: boolean;
    getOverlayState: (progress: number) => OverlayRenderState;
    onStepFrame: (progress: number, frameIdx: number, totalFrames: number) => void;
  }): Promise<{ saved: boolean; outPath?: string; error?: string }> {
    const {
      webglCanvas,
      durationSec,
      fps = 60,
      filename = 'memory-desk-2026-douyin-1080p60.mp4',
      includeBgm = false,
      getOverlayState,
      onStepFrame,
    } = params;

    this.aborted = false;

    const startRes = await fetch('/@mp4-export/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, fps, includeBgm }),
    });
    const startJson = (await startRes.json()) as { ok?: boolean; error?: string };
    if (!startJson.ok) {
      return { saved: false, error: startJson.error || '无法启动本地 FFmpeg 编码器' };
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = 1920;
    offscreen.height = 1080;
    const ctx = offscreen.getContext('2d')!;

    const cruiseFrames = Math.round(durationSec * fps);
    const holdOutroFrames = Math.round(fps * 2.0); // 2.0s serene hold on final panoramic fireworks
    const totalFrames = cruiseFrames + holdOutroFrames;

    simClock.offlineActive = true;
    simClock.delta = 1 / fps;
    simClock.time = 0;

    try {
      // Position at t=0 and let 1080p DPR resize + EffectComposer buffers settle for 3 frames
      onStepFrame(0, 0, totalFrames);
      await waitAnimationFrames(3);

      for (let f = 0; f < totalFrames; f++) {
        if (this.aborted) {
          await fetch('/@mp4-export/abort', { method: 'POST' }).catch(() => {});
          return { saved: false };
        }

        const progress = Math.min(1, f / cruiseFrames);
        // Lock virtual simulation time strictly to frame index / fps so particles & fireworks never fast-forward!
        simClock.time = f / fps;
        onStepFrame(progress, f, totalFrames);

        // Wait 1 RAF so R3F + EffectComposer render this exact progress + virtual time step
        await waitAnimationFrames(1);

        ctx.fillStyle = '#050508';
        ctx.fillRect(0, 0, 1920, 1080);
        drawCoverFit(ctx, webglCanvas, 1920, 1080);
        drawCinemaOverlayOnCanvas(ctx, 1920, 1080, getOverlayState(progress));

        const jpegBlob = await canvasToBlob(offscreen, 'image/jpeg', 0.91);
        if (!jpegBlob) {
          await fetch('/@mp4-export/abort', { method: 'POST' }).catch(() => {});
          return { saved: false, error: '离屏帧编码失败' };
        }

        const frameRes = await fetch('/@mp4-export/frame', {
          method: 'POST',
          headers: { 'Content-Type': 'image/jpeg' },
          body: jpegBlob,
        });
        if (!frameRes.ok) {
          await fetch('/@mp4-export/abort', { method: 'POST' }).catch(() => {});
          return { saved: false, error: '写入 FFmpeg 视频管道失败' };
        }
      }

      const finRes = await fetch('/@mp4-export/finish', { method: 'POST' });
      const finJson = (await finRes.json()) as { ok?: boolean; outPath?: string; error?: string };
      if (!finJson.ok) {
        return { saved: false, error: finJson.error || 'FFmpeg 封装 MP4 失败' };
      }

      return { saved: true, outPath: finJson.outPath };
    } finally {
      simClock.offlineActive = false;
    }
  }

  abort(): void {
    this.aborted = true;
  }
}

/**
 * Built-in 1080p60 WebM Fallback Exporter (pure browser MediaRecorder, zero local FFmpeg required).
 */
export class CinemaWebMExporter {
  private offscreen: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private rafId = 0;
  private running = false;
  private aborted = false;

  constructor() {
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = 1920;
    this.offscreen.height = 1080;
    this.ctx = this.offscreen.getContext('2d')!;
  }

  start(
    webglCanvas: HTMLCanvasElement,
    getState: () => OverlayRenderState,
    onDone: (saved: boolean, error?: string) => void,
    audioElement?: HTMLAudioElement | null,
  ): void {
    if (this.running) return;
    if (typeof MediaRecorder === 'undefined') {
      onDone(false, '当前浏览器不支持 MediaRecorder，建议使用 OBS 全屏直录。');
      return;
    }

    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

    this.chunks = [];
    this.running = true;

    const videoStream = this.offscreen.captureStream(60);

    if (audioElement && !audioElement.paused && !audioElement.muted) {
      const capFn = (audioElement as HTMLAudioElement & { captureStream?: () => MediaStream }).captureStream;
      if (typeof capFn === 'function') {
        try {
          const aStream = capFn.call(audioElement);
          aStream.getAudioTracks().forEach((track) => videoStream.addTrack(track));
        } catch {
          // Ignore audio capture error
        }
      }
    }

    try {
      this.recorder = new MediaRecorder(videoStream, {
        mimeType: mimeType || undefined,
        videoBitsPerSecond: 16_000_000,
      });
    } catch (err) {
      this.running = false;
      onDone(false, err instanceof Error ? err.message : '无法初始化视频编码器');
      return;
    }

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    this.recorder.onstop = () => {
      cancelAnimationFrame(this.rafId);
      const shouldSave = this.chunks.length > 0 && !this.aborted;
      if (shouldSave) {
        const blob = new Blob(this.chunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `memory-desk-2026-1080p60-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 6000);
      }
      this.chunks = [];
      this.running = false;
      onDone(shouldSave);
    };

    this.aborted = false;
    this.recorder.start(250);

    const drawLoop = () => {
      if (!this.running) return;
      this.ctx.fillStyle = '#050508';
      this.ctx.fillRect(0, 0, 1920, 1080);
      drawCoverFit(this.ctx, webglCanvas, 1920, 1080);
      drawCinemaOverlayOnCanvas(this.ctx, 1920, 1080, getState());
      this.rafId = requestAnimationFrame(drawLoop);
    };
    drawLoop();
  }

  finish(): void {
    if (!this.running || !this.recorder) return;
    if (this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
  }

  abort(): void {
    if (!this.running || !this.recorder) return;
    this.aborted = true;
    cancelAnimationFrame(this.rafId);
    if (this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
  }
}
