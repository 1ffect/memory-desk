import { Buffer } from 'node:buffer';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const PHOTO_CATEGORIES = ['wall', 'daily', 'travel', 'work', 'album'] as const;
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);

interface DiscoveredPhoto {
  url: string;
  filename: string;
  category: (typeof PHOTO_CATEGORIES)[number];
  publicSafe: boolean;
}

interface PhotoManifest {
  photos: Record<(typeof PHOTO_CATEGORIES)[number], DiscoveredPhoto[]>;
  hasBgm: boolean;
}

function scanPublicAssets(rootDir: string): PhotoManifest {
  const publicDir = path.resolve(rootDir, 'public');
  const photos: PhotoManifest['photos'] = {
    wall: [],
    daily: [],
    travel: [],
    work: [],
    album: [],
  };

  for (const category of PHOTO_CATEGORIES) {
    const dir = path.join(publicDir, 'photos', category);
    if (!fs.existsSync(dir)) continue;

    const entries = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter((name) => IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase()))
      .sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }));

    photos[category] = entries.map((filename) => ({
      url: `/photos/${category}/${encodeURIComponent(filename)}`,
      filename,
      category,
      publicSafe: !filename.toLowerCase().startsWith('_private'),
    }));
  }

  const hasBgm = fs.existsSync(path.join(publicDir, 'bgm.mp3'));
  return { photos, hasBgm };
}

function resolveFfmpegBinary(): string | null {
  const probe = spawnSync('ffmpeg', ['-version']);
  if (!probe.error && probe.status === 0) {
    return 'ffmpeg';
  }
  // Auto-discover WinGet FFmpeg installation on Windows without hardcoding user paths
  const packagesDir = path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(packagesDir)) {
    const pkgDirs = fs
      .readdirSync(packagesDir, { withFileTypes: true })
      .filter((d) => !d.isFile() && d.name.startsWith('Gyan.FFmpeg'));
    for (const pkg of pkgDirs) {
      const pkgPath = path.join(packagesDir, pkg.name);
      const subDirs = fs.readdirSync(pkgPath, { withFileTypes: true }).filter((d) => !d.isFile());
      for (const sub of subDirs) {
        const candidate = path.join(pkgPath, sub.name, 'bin', 'ffmpeg.exe');
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    }
  }
  return null;
}

interface IncomingReq {
  method?: string;
  url?: string;
  on(event: 'data', cb: (chunk: Uint8Array) => void): void;
  on(event: 'end', cb: () => void): void;
  on(event: 'error', cb: (err: Error) => void): void;
}

interface OutgoingRes {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
}

function readRequestBuffer(req: IncomingReq): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res: OutgoingRes, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function photoManifestAndExporterPlugin(): Plugin {
  const virtualModuleId = 'virtual:photo-manifest';
  const resolvedVirtualModuleId = '\0' + virtualModuleId;
  let projectRoot = '';

  let activeFfmpeg: ChildProcess | null = null;
  let activeOutPath = '';
  let ffmpegStderr = '';

  return {
    name: 'memory-desk-photo-manifest-and-exporter',
    configResolved(config) {
      projectRoot = config.root;
    },
    resolveId(id) {
      if (id === virtualModuleId) {
        return resolvedVirtualModuleId;
      }
      return null;
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        const manifest = scanPublicAssets(projectRoot);
        return `export const photoManifest = ${JSON.stringify(manifest, null, 2)};\nexport default photoManifest;`;
      }
      return null;
    },
    configureServer(server) {
      server.middlewares.use('/@photo-manifest.json', (_req, res) => {
        const manifest = scanPublicAssets(projectRoot);
        sendJson(res as unknown as OutgoingRes, 200, manifest);
      });

      // Check local FFmpeg availability for frame-exact 1080p60 H.264 MP4 export
      server.middlewares.use('/@mp4-export/status', (_req, res) => {
        const bin = resolveFfmpegBinary();
        sendJson(res as unknown as OutgoingRes, 200, {
          available: Boolean(bin),
          exportsDir: path.join(projectRoot, 'exports'),
        });
      });

      // Save 1920x1080 PNG cover directly to exports/
      server.middlewares.use('/@png-export/save', async (req, res) => {
        const r = req as unknown as IncomingReq;
        const w = res as unknown as OutgoingRes;
        if (r.method !== 'POST') {
          sendJson(w, 405, { ok: false, error: 'Method Not Allowed' });
          return;
        }
        try {
          const buf = await readRequestBuffer(r);
          const exportsDir = path.join(projectRoot, 'exports');
          fs.mkdirSync(exportsDir, { recursive: true });
          const outPath = path.join(exportsDir, 'memory-desk-2026-cover.png');
          fs.writeFileSync(outPath, buf);
          sendJson(w, 200, { ok: true, outPath, sizeBytes: buf.length });
        } catch (err) {
          sendJson(w, 500, { ok: false, error: String(err) });
        }
      });

      // Start FFmpeg image2pipe -> H.264 1080p60 MP4 encoder
      server.middlewares.use('/@mp4-export/start', async (req, res) => {
        const r = req as unknown as IncomingReq;
        const w = res as unknown as OutgoingRes;
        if (r.method !== 'POST') {
          sendJson(w, 405, { ok: false });
          return;
        }
        const ffmpegBin = resolveFfmpegBinary();
        if (!ffmpegBin) {
          sendJson(w, 200, { ok: false, available: false, error: 'FFmpeg not found' });
          return;
        }

        try {
          if (activeFfmpeg) {
            activeFfmpeg.kill('SIGKILL');
            activeFfmpeg = null;
          }
          const bodyBuf = await readRequestBuffer(r);
          const body = bodyBuf.length > 0 ? (JSON.parse(bodyBuf.toString('utf8')) as { filename?: string; fps?: number; includeBgm?: boolean }) : {};
          const safeName = path.basename(body.filename || 'memory-desk-2026-douyin-1080p60.mp4');
          const fps = body.fps || 60;

          const exportsDir = path.join(projectRoot, 'exports');
          fs.mkdirSync(exportsDir, { recursive: true });
          activeOutPath = path.join(exportsDir, safeName);
          ffmpegStderr = '';

          const bgmPath = path.join(projectRoot, 'public', 'bgm.mp3');
          const useBgm = Boolean(body.includeBgm) && fs.existsSync(bgmPath);

          const args: string[] = [
            '-y',
            '-f', 'image2pipe',
            '-c:v', 'mjpeg',
            '-framerate', String(fps),
            '-i', '-',
          ];

          if (useBgm) {
            args.push('-stream_loop', '-1', '-i', bgmPath, '-shortest', '-c:a', 'aac', '-b:a', '192k');
          }

          args.push(
            '-vf', 'format=yuv420p',
            '-c:v', 'libx264',
            '-pix_fmt', 'yuv420p',
            '-preset', 'fast',
            '-crf', '17',
            '-movflags', '+faststart',
            activeOutPath,
          );

          activeFfmpeg = spawn(ffmpegBin, args, { stdio: ['pipe', 'ignore', 'pipe'] });
          if (activeFfmpeg.stderr) {
            activeFfmpeg.stderr.on('data', (chunk) => {
              ffmpegStderr = (ffmpegStderr + Buffer.concat([chunk]).toString('utf8')).slice(-2000);
            });
          }

          sendJson(w, 200, { ok: true, available: true, outPath: activeOutPath });
        } catch (err) {
          sendJson(w, 500, { ok: false, error: String(err) });
        }
      });

      // Stream single rendered 1920x1080 JPEG frame into FFmpeg stdin
      server.middlewares.use('/@mp4-export/frame', async (req, res) => {
        const r = req as unknown as IncomingReq;
        const w = res as unknown as OutgoingRes;
        if (!activeFfmpeg || !activeFfmpeg.stdin) {
          sendJson(w, 400, { ok: false, error: 'No active FFmpeg session' });
          return;
        }
        try {
          const frameBuf = await readRequestBuffer(r);
          const stdin = activeFfmpeg.stdin;
          const canContinue = stdin.write(frameBuf);
          if (!canContinue) {
            await new Promise<void>((resolve) => stdin.once('drain', () => resolve()));
          }
          sendJson(w, 200, { ok: true });
        } catch (err) {
          sendJson(w, 500, { ok: false, error: String(err) });
        }
      });

      // Finalize MP4 file
      server.middlewares.use('/@mp4-export/finish', async (_req, res) => {
        const w = res as unknown as OutgoingRes;
        const proc = activeFfmpeg;
        if (!proc || !proc.stdin) {
          sendJson(w, 400, { ok: false, error: 'No active FFmpeg session' });
          return;
        }
        activeFfmpeg = null;
        try {
          const exitCode = await new Promise<number | null>((resolve, reject) => {
            proc.once('close', (code) => resolve(typeof code === 'number' ? code : 0));
            proc.once('error', (err) => reject(err));
            proc.stdin!.end();
          });
          if (exitCode !== 0) {
            sendJson(w, 500, { ok: false, error: `FFmpeg exited with ${exitCode}: ${ffmpegStderr}` });
            return;
          }
          const stats = fs.statSync(activeOutPath);
          sendJson(w, 200, { ok: true, outPath: activeOutPath, sizeBytes: stats.size });
        } catch (err) {
          sendJson(w, 500, { ok: false, error: String(err) });
        }
      });

      // Abort active MP4 encoding
      server.middlewares.use('/@mp4-export/abort', (_req, res) => {
        const w = res as unknown as OutgoingRes;
        if (activeFfmpeg) {
          activeFfmpeg.kill('SIGKILL');
          activeFfmpeg = null;
        }
        sendJson(w, 200, { ok: true });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), photoManifestAndExporterPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1800,
  },
});
