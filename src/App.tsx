import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildPhotoCollectionFromMemory,
  loadPhotoCollection,
  type MemoryPhotoPayload,
  type PhotoCollection,
} from './utils/photoManager';
import {
  COVER_FRAME_PROGRESS,
  STATION_JUMPS,
  type DurationPreset,
  type SeasonOverride,
  type StationId,
} from './utils/timeline';
import { CinemaWebMExporter, OfflineMp4Exporter, exportCoverPng } from './utils/videoExporter';
import type { CameraJumpCommand } from './components/scene/CameraDirector';
import { MemoryDeskScene, type RenderQuality } from './components/scene/MemoryDeskScene';
import { CinemaOverlay } from './components/ui/CinemaOverlay';
import { DirectorHUD } from './components/ui/DirectorHUD';

export const App: React.FC = () => {
  const isEmbedMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('embed') === '1';

  const [collection, setCollection] = useState<PhotoCollection | null>(null);

  // Playback & Director state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isOfflineStepping, setIsOfflineStepping] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState<DurationPreset>(45);
  const [countdownEnabled, setCountdownEnabled] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [cinemaBars, setCinemaBars] = useState(false);
  const [seasonOverride, setSeasonOverride] = useState<SeasonOverride>('auto');
  const [publicSafeMode, setPublicSafeMode] = useState(false);
  const [qualityMode, setQualityMode] = useState<RenderQuality>('smooth');
  const [showCoverGuide, setShowCoverGuide] = useState(false);
  const [isCoverMode, setIsCoverMode] = useState(false);
  // 嵌入 Agent 工作台时默认收起底部导演台，保持画面纯净
  const [hudVisible, setHudVisible] = useState(!isEmbedMode);
  const [bgmEnabled, setBgmEnabled] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [jumpCommand, setJumpCommand] = useState<CameraJumpCommand | null>(null);

  const progressRef = useRef(0);
  const jumpNonceRef = useRef(1);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const exporterRef = useRef<CinemaWebMExporter | null>(null);
  const mp4ExporterRef = useRef<OfflineMp4Exporter | null>(null);
  const autoRecordTriggeredRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const countdownTimerRef = useRef<number | null>(null);

  // Keep latest values accessible inside exporter RAF loop
  const publicSafeRef = useRef(publicSafeMode);
  const cinemaBarsRef = useRef(cinemaBars);
  publicSafeRef.current = publicSafeMode;
  cinemaBarsRef.current = cinemaBars;

  // Load real photos from public/photos/* or generate ~73 cohesive placeholders
  useEffect(() => {
    let active = true;
    let loaded: PhotoCollection | null = null;

    loadPhotoCollection().then((col) => {
      if (!active) {
        col.dispose();
        return;
      }
      loaded = col;
      setCollection(col);
    });

    return () => {
      active = false;
      if (loaded) loaded.dispose();
    };
  }, []);

  // Audio playback synchronization (default muted)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !collection?.hasBgm) return;
    audio.muted = !bgmEnabled;
    if (bgmEnabled && (isPlaying || isExporting)) {
      audio.play().catch(() => {
        // Browser autoplay policy fallback
      });
    } else if (!bgmEnabled) {
      audio.pause();
    }
  }, [bgmEnabled, isPlaying, isExporting, collection?.hasBgm]);

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
  }, []);

  const flashNotice = useCallback((msg: string) => {
    setExportMessage(msg);
    window.setTimeout(() => {
      setExportMessage((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  const triggerJump = useCallback((targetProgress: number, instant = false) => {
    progressRef.current = targetProgress;
    setProgress(targetProgress);
    jumpNonceRef.current += 1;
    setJumpCommand({
      nonce: jumpNonceRef.current,
      progress: targetProgress,
      instant,
    });
  }, []);

  const startImmediateCruise = useCallback(() => {
    const restartingFromEndOrCover = isCoverMode || progressRef.current >= 0.95;
    if (isCoverMode) {
      setIsCoverMode(false);
      setSeasonOverride('auto');
    }
    if (restartingFromEndOrCover) {
      triggerJump(0, true);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
    }
    setIsPlaying(true);
  }, [isCoverMode, triggerJump]);

  const handleTogglePlay = useCallback(() => {
    if (isExporting) return;

    if (countdown !== null) {
      clearCountdown();
      return;
    }

    if (isPlaying) {
      setIsPlaying(false);
      return;
    }

    if (countdownEnabled) {
      setIsCoverMode(false);
      if (progressRef.current >= 0.985) {
        triggerJump(0, true);
      }
      setCountdown(3);
      let left = 3;
      countdownTimerRef.current = window.setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearCountdown();
          startImmediateCruise();
        } else {
          setCountdown(left);
        }
      }, 1000);
    } else {
      startImmediateCruise();
    }
  }, [isExporting, countdown, clearCountdown, isPlaying, countdownEnabled, triggerJump, startImmediateCruise]);

  const handleStopAll = useCallback(() => {
    clearCountdown();
    setIsPlaying(false);
    if (isExporting) {
      exporterRef.current?.abort();
      mp4ExporterRef.current?.abort();
      setIsExporting(false);
      setIsOfflineStepping(false);
      flashNotice('已取消视频导出');
    }
  }, [clearCountdown, isExporting, flashNotice]);

  const handleCruiseFinish = useCallback(() => {
    setIsPlaying(false);
    if (isExporting && !isOfflineStepping) {
      window.setTimeout(() => {
        exporterRef.current?.finish();
      }, 450);
    }
  }, [isExporting, isOfflineStepping]);

  const handleScrub = useCallback(
    (next: number) => {
      setIsCoverMode(false);
      setIsPlaying(false);
      triggerJump(next, true);
    },
    [triggerJump],
  );

  // 核心桥接：点击 3D 角落时，镜头飞过去 + 反向通知外层 AI Agent 宿主
  const handleJumpStation = useCallback(
    (station: StationId) => {
      const target = STATION_JUMPS.find((s) => s.id === station);
      if (!target) return;
      setIsCoverMode(false);
      setIsPlaying(false);
      triggerJump(target.progress, false);

      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'MEMORY_STATION_SELECTED',
            station,
            progress: target.progress,
          },
          '*',
        );
      }
    },
    [triggerJump],
  );

  // 核心桥接：接收来自 AI Agent 宿主的实时控制与隐私同步指令
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'MEMORY_DESK_SYNC') {
        if (typeof data.publicSafeMode === 'boolean') {
          setPublicSafeMode(data.publicSafeMode);
        }
        if (data.seasonOverride) {
          setSeasonOverride(data.seasonOverride as SeasonOverride);
        }
        if (typeof data.hudVisible === 'boolean') {
          setHudVisible(data.hudVisible);
        }
      } else if (data.type === 'MEMORY_DESK_JUMP' && data.station) {
        const target = STATION_JUMPS.find((s) => s.id === data.station);
        if (target) {
          setIsCoverMode(false);
          setIsPlaying(false);
          triggerJump(target.progress, Boolean(data.instant));
        }
      } else if (data.type === 'MEMORY_DESK_PLAY') {
        if (data.playing) {
          startImmediateCruise();
        } else {
          setIsPlaying(false);
        }
      }
    };

    window.addEventListener('message', onMessage);
    // 通知父窗口 3D 记忆书桌已就绪
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'MEMORY_DESK_READY' }, '*');
    }
    return () => window.removeEventListener('message', onMessage);
  }, [triggerJump, startImmediateCruise]);

  const handleEnterCoverFrame = useCallback(() => {
    setIsPlaying(false);
    setSeasonOverride('winter');
    setIsCoverMode(true);
    triggerJump(COVER_FRAME_PROGRESS, false);
    flashNotice('已定位至「2027 全景烟花封面帧」');
  }, [triggerJump, flashNotice]);

  const handleExportCoverPng = useCallback(async () => {
    if (!webglCanvasRef.current) return;
    const savedPath = await exportCoverPng(webglCanvasRef.current, {
      progress: progressRef.current,
      publicSafeMode,
      cinemaBars,
      isCoverShot: true,
    });
    flashNotice(savedPath ? `已导出高清 PNG 封面（已同步保存至 exports/ 目录）` : '已导出 1920×1080 高清 PNG 封面');
  }, [publicSafeMode, cinemaBars, flashNotice]);

  const handleToggleWebMExport = useCallback(async () => {
    if (isExporting) {
      exporterRef.current?.abort();
      mp4ExporterRef.current?.abort();
      setIsExporting(false);
      setIsOfflineStepping(false);
      setIsPlaying(false);
      flashNotice('已中止视频导出');
      return;
    }

    if (!webglCanvasRef.current) return;
    clearCountdown();
    setIsCoverMode(false);
    setSeasonOverride('auto');

    const canMp4 = await OfflineMp4Exporter.isAvailable();
    if (canMp4) {
      if (!mp4ExporterRef.current) {
        mp4ExporterRef.current = new OfflineMp4Exporter();
      }
      setIsExporting(true);
      setIsOfflineStepping(true);
      setIsPlaying(false);

      const res = await mp4ExporterRef.current.run({
        webglCanvas: webglCanvasRef.current,
        durationSec: duration,
        fps: 60,
        filename: `memory-desk-2026-${publicSafeRef.current ? 'douyin-public' : 'full'}-${duration}s-1080p60.mp4`,
        includeBgm: bgmEnabled && Boolean(collection?.hasBgm),
        getOverlayState: (p) => ({
          progress: p,
          publicSafeMode: publicSafeRef.current,
          cinemaBars: cinemaBarsRef.current,
        }),
        onStepFrame: (p, frameIdx) => {
          progressRef.current = p;
          if (frameIdx % 12 === 0 || p >= 1) {
            setProgress(p);
          }
        },
      });

      setIsExporting(false);
      setIsOfflineStepping(false);
      if (res.error) {
        flashNotice(`导出失败：${res.error}`);
      } else if (res.saved) {
        flashNotice(`已导出 1080p60 MP4 至 ${res.outPath ?? 'exports/'}`);
      }
      return;
    }

    triggerJump(0, true);
    if (audioRef.current && bgmEnabled && collection?.hasBgm) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }

    if (!exporterRef.current) {
      exporterRef.current = new CinemaWebMExporter();
    }

    setIsExporting(true);
    setIsPlaying(true);

    exporterRef.current.start(
      webglCanvasRef.current,
      () => ({
        progress: progressRef.current,
        publicSafeMode: publicSafeRef.current,
        cinemaBars: cinemaBarsRef.current,
      }),
      (saved, err) => {
        setIsExporting(false);
        setIsPlaying(false);
        if (err) {
          flashNotice(`导出失败：${err}`);
        } else if (saved) {
          flashNotice('1080p60 WebM 短片已生成并开始下载');
        }
      },
      audioRef.current,
    );
  }, [isExporting, clearCountdown, duration, triggerJump, bgmEnabled, collection?.hasBgm, flashNotice]);

  useEffect(() => {
    if (!collection || autoRecordTriggeredRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('auto_record');
    if (mode !== 'douyin30' && mode !== 'douyin45') return;
    autoRecordTriggeredRef.current = true;
    const targetDuration: DurationPreset = mode === 'douyin30' ? 30 : 45;

    const runAutoExport = async () => {
      document.body.dataset.autoRecordState = 'running';
      setPublicSafeMode(true);
      publicSafeRef.current = true;
      setDuration(targetDuration);
      setQualityMode('smooth');

      while (!webglCanvasRef.current) {
        await new Promise((r) => setTimeout(r, 100));
      }

      setSeasonOverride('winter');
      setIsCoverMode(true);
      triggerJump(COVER_FRAME_PROGRESS, true);
      await new Promise((r) => setTimeout(r, 600));
      await exportCoverPng(
        webglCanvasRef.current,
        {
          progress: COVER_FRAME_PROGRESS,
          publicSafeMode: true,
          cinemaBars: false,
          isCoverShot: true,
        },
        { triggerBrowserDownload: false },
      );

      setIsCoverMode(false);
      setSeasonOverride('auto');
      setIsExporting(true);
      setIsOfflineStepping(true);

      const exporter = new OfflineMp4Exporter();
      mp4ExporterRef.current = exporter;
      const res = await exporter.run({
        webglCanvas: webglCanvasRef.current,
        durationSec: targetDuration,
        fps: 60,
        filename: 'memory-desk-2026-douyin-1080p60.mp4',
        includeBgm: false,
        getOverlayState: (p) => ({
          progress: p,
          publicSafeMode: true,
          cinemaBars: false,
        }),
        onStepFrame: (p, frameIdx) => {
          progressRef.current = p;
          if (frameIdx % 20 === 0 || p >= 1) {
            setProgress(p);
          }
        },
      });

      setIsExporting(false);
      setIsOfflineStepping(false);
      document.body.dataset.autoRecordState = res.saved ? 'done' : 'error';
      if (res.saved) {
        flashNotice(`录制完成：${res.outPath}`);
      } else if (res.error) {
        flashNotice(`录制失败：${res.error}`);
      }
    };

    runAutoExport();
  }, [collection, triggerJump, flashNotice]);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleCanvasReady = useCallback((canvas: HTMLCanvasElement) => {
    webglCanvasRef.current = canvas;
  }, []);

  // 核心桥接：接收来自 AI Agent 宿主的实时控制与隐私同步指令
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'MEMORY_DESK_SYNC') {
        if (typeof data.publicSafeMode === 'boolean') {
          setPublicSafeMode(data.publicSafeMode);
        }
        if (data.seasonOverride) {
          setSeasonOverride(data.seasonOverride as SeasonOverride);
        }
        if (typeof data.hudVisible === 'boolean') {
          setHudVisible(data.hudVisible);
        }
        // ← 把更新照片记忆的这段插在这里
      } else if (data.type === 'MEMORY_DESK_JUMP' && data.station) {
        const target = STATION_JUMPS.find((s) => s.id === data.station);
        if (target) {
          setIsCoverMode(false);
          setIsPlaying(false);
          triggerJump(target.progress, Boolean(data.instant));
        }
      } else if (data.type === 'MEMORY_DESK_PLAY') {
        if (data.playing) {
          startImmediateCruise();
        } else {
          setIsPlaying(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleStopAll]);

  const isCleanRecordingMode = isPlaying || countdown !== null || isExporting;

  return (
    <div
      className={`relative flex h-screen w-screen items-center justify-center overflow-hidden bg-[#050508] ${
        isCleanRecordingMode ? 'cinema-cursor-hidden' : ''
      }`}
    >
      {collection?.hasBgm && <audio ref={audioRef} src="/bgm.mp3" loop preload="auto" />}

      <div
        className="relative overflow-hidden bg-[#0b090b] shadow-[0_0_90px_rgba(0,0,0,0.9)]"
        style={{
          width: 'min(100vw, calc(100vh * 16 / 9))',
          height: 'min(100vh, calc(100vw * 9 / 16))',
        }}
      >
        {collection ? (
          <MemoryDeskScene
            collection={collection}
            publicSafeMode={publicSafeMode}
            qualityMode={qualityMode}
            isPlaying={isPlaying}
            isExporting={isExporting}
            isOfflineStepping={isOfflineStepping}
            duration={duration}
            seasonOverride={seasonOverride}
            progressRef={progressRef}
            jumpCommand={jumpCommand}
            onProgressSync={setProgress}
            onCruiseFinish={handleCruiseFinish}
            onSelectStation={handleJumpStation}
            onCanvasReady={handleCanvasReady}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#0d0a09] text-amber-100/80">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-300/30 border-t-amber-300" />
            <p className="mt-4 font-serif text-sm tracking-[0.2em]">正在点亮 2026 记忆书桌…</p>
          </div>
        )}

        <CinemaOverlay
          progress={progress}
          publicSafeMode={publicSafeMode}
          cinemaBars={cinemaBars}
          showCoverGuide={showCoverGuide}
          isCoverMode={isCoverMode}
          isCleanRecordingMode={isCleanRecordingMode}
          countdown={countdown}
        />
      </div>

      <DirectorHUD
        visible={hudVisible}
        isPlaying={isPlaying}
        isExporting={isExporting}
        progress={progress}
        duration={duration}
        countdownEnabled={countdownEnabled}
        cinemaBars={cinemaBars}
        seasonOverride={seasonOverride}
        publicSafeMode={publicSafeMode}
        qualityMode={qualityMode}
        showCoverGuide={showCoverGuide}
        isCoverMode={isCoverMode}
        hasBgm={collection?.hasBgm ?? false}
        bgmEnabled={bgmEnabled}
        realPhotoCount={collection?.totalRealCount ?? 0}
        exportMessage={exportMessage}
        onTogglePlay={handleTogglePlay}
        onScrub={handleScrub}
        onJumpStation={handleJumpStation}
        onChangeDuration={setDuration}
        onToggleCountdown={() => setCountdownEnabled((v) => !v)}
        onToggleCinemaBars={() => setCinemaBars((v) => !v)}
        onChangeSeason={setSeasonOverride}
        onTogglePublicSafe={() => setPublicSafeMode((v) => !v)}
        onToggleQuality={() => setQualityMode((q) => (q === 'smooth' ? 'ultra' : 'smooth'))}
        onToggleCoverGuide={() => setShowCoverGuide((v) => !v)}
        onEnterCoverFrame={handleEnterCoverFrame}
        onExportCoverPng={handleExportCoverPng}
        onToggleWebMExport={handleToggleWebMExport}
        onToggleBgm={() => {
          if (!collection?.hasBgm) {
            flashNotice('未检测到 public/bgm.mp3，放入音频后刷新即可预览配乐');
            return;
          }
          setBgmEnabled((v) => !v);
        }}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleHudVisible={() => setHudVisible((v) => !v)}
      />
    </div>
  );
};

export default App;
