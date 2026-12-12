import React from 'react';
import {
  Camera,
  Clapperboard,
  Eye,
  EyeOff,
  Film,
  Frame,
  Maximize2,
  Pause,
  Play,
  Shield,
  ShieldCheck,
  Sparkles,
  Timer,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { RenderQuality } from '../scene/MemoryDeskScene';
import {
  STATION_JUMPS,
  type DurationPreset,
  type SeasonOverride,
  type StationId,
} from '../../utils/timeline';

interface DirectorHUDProps {
  visible: boolean;
  isPlaying: boolean;
  isExporting: boolean;
  progress: number;
  duration: DurationPreset;
  countdownEnabled: boolean;
  cinemaBars: boolean;
  seasonOverride: SeasonOverride;
  publicSafeMode: boolean;
  qualityMode: RenderQuality;
  showCoverGuide: boolean;
  isCoverMode: boolean;
  hasBgm: boolean;
  bgmEnabled: boolean;
  realPhotoCount: number;
  exportMessage: string | null;
  onTogglePlay: () => void;
  onScrub: (progress: number) => void;
  onJumpStation: (station: StationId) => void;
  onChangeDuration: (d: DurationPreset) => void;
  onToggleCountdown: () => void;
  onToggleCinemaBars: () => void;
  onChangeSeason: (s: SeasonOverride) => void;
  onTogglePublicSafe: () => void;
  onToggleQuality: () => void;
  onToggleCoverGuide: () => void;
  onEnterCoverFrame: () => void;
  onExportCoverPng: () => void;
  onToggleWebMExport: () => void;
  onToggleBgm: () => void;
  onToggleFullscreen: () => void;
  onToggleHudVisible: () => void;
}

const SEASON_OPTIONS: Array<{ id: SeasonOverride; label: string }> = [
  { id: 'auto', label: '自动四季' },
  { id: 'spring', label: '春' },
  { id: 'summer', label: '夏' },
  { id: 'autumn', label: '秋' },
  { id: 'winter', label: '冬' },
];

const DURATION_OPTIONS: Array<{ value: DurationPreset; label: string }> = [
  { value: 30, label: '30s 抖音' },
  { value: 45, label: '45s 电影' },
  { value: 65, label: '65s 完整' },
];

export const DirectorHUD: React.FC<DirectorHUDProps> = ({
  visible,
  isPlaying,
  isExporting,
  progress,
  duration,
  countdownEnabled,
  cinemaBars,
  seasonOverride,
  publicSafeMode,
  qualityMode,
  showCoverGuide,
  isCoverMode,
  hasBgm,
  bgmEnabled,
  realPhotoCount,
  exportMessage,
  onTogglePlay,
  onScrub,
  onJumpStation,
  onChangeDuration,
  onToggleCountdown,
  onToggleCinemaBars,
  onChangeSeason,
  onTogglePublicSafe,
  onToggleQuality,
  onToggleCoverGuide,
  onEnterCoverFrame,
  onExportCoverPng,
  onToggleWebMExport,
  onToggleBgm,
  onToggleFullscreen,
  onToggleHudVisible,
}) => {
  // While exporting WebM, show only a tiny corner pill (not captured by offscreen canvas) with abort button
  if (isExporting) {
    return (
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-full border border-amber-400/40 bg-[#14100d]/85 px-4 py-2 text-xs text-amber-100 shadow-2xl backdrop-blur-md">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
        <span className="font-mono">
          正在逐帧渲染高清 1080p60 视频 · {Math.round(progress * 100)}%
        </span>
        <button
          type="button"
          onClick={onToggleWebMExport}
          className="rounded-full bg-rose-500/25 px-2.5 py-0.5 text-rose-200 hover:bg-rose-500/40 transition"
        >
          停止 (ESC)
        </button>
      </div>
    );
  }

  // Completely hidden during Space auto-cruise
  if (isPlaying) return null;

  // Compact restore chip when HUD is folded via H
  if (!visible) {
    return (
      <button
        type="button"
        onClick={onToggleHudVisible}
        className="fixed bottom-4 right-4 z-40 flex items-center gap-1.5 rounded-full border border-amber-200/20 bg-[#15110e]/70 px-3 py-1.5 text-xs text-amber-100/80 backdrop-blur-md hover:bg-[#1f1813]/90 hover:text-amber-100 transition"
        title="按 H 键呼出导演控制台"
      >
        <Eye className="h-3.5 w-3.5 text-amber-300" />
        <span>导演控制台 (H)</span>
      </button>
    );
  }

  const currentSec = Math.round(progress * duration * 10) / 10;

  return (
    <div className="fixed inset-x-0 bottom-3 z-40 mx-auto w-[min(1180px,96vw)] px-2">
      <div className="rounded-2xl border border-amber-200/15 bg-[#120e0c]/78 px-4 py-3 text-[#f4eadc] shadow-[0_14px_45px_rgba(0,0,0,0.65)] backdrop-blur-xl">
        {/* Top Row: Play/Scrubber + Station Quick Jumps */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex items-center gap-1.5 rounded-xl bg-amber-400/90 px-3.5 py-1.5 text-xs font-semibold text-[#1a130c] shadow hover:bg-amber-300 transition"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            <span>一镜巡航 (Space)</span>
          </button>

          {/* Progress Scrubber */}
          <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
            <span className="w-10 text-right font-mono text-[11px] text-amber-200/85">
              {currentSec.toFixed(1)}s
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.001}
              value={progress}
              onChange={(e) => onScrub(parseFloat(e.target.value))}
              className="director-range flex-1"
            />
            <span className="w-9 font-mono text-[11px] text-stone-400">{duration}s</span>
          </div>

          {/* Photo source badge & hide button */}
          <div className="hidden items-center gap-2 text-[11px] text-stone-400 md:flex">
            <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono">
              {realPhotoCount > 0 ? `已载入 ${realPhotoCount} 张实拍` : '默认 73 张示例占位'}
            </span>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="rounded-lg bg-white/5 p-1.5 text-stone-300 hover:bg-white/15 hover:text-white transition"
              title="切换全屏 (F11)"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleHudVisible}
              className="rounded-lg bg-white/5 p-1.5 text-stone-300 hover:bg-white/15 hover:text-white transition"
              title="隐藏控制台 (H)"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Middle Row: 9 Station Direct Jump Pills */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-stone-400">镜头直达:</span>
          {STATION_JUMPS.map((st) => {
            const active = Math.abs(progress - st.progress) < 0.045 && !isCoverMode;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onJumpStation(st.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
                  active
                    ? 'bg-amber-300/25 text-amber-200 ring-1 ring-amber-300/45'
                    : 'bg-white/[0.05] text-stone-300 hover:bg-white/[0.12] hover:text-white'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>

        {/* Bottom Row: Duration, Season, Privacy, Recording Options, Cover & WebM Export */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
          {/* Left group: Duration + Season + Privacy */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Duration presets */}
            <div className="flex items-center rounded-lg bg-white/[0.05] p-0.5">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeDuration(opt.value)}
                  className={`rounded-md px-2 py-1 transition ${
                    duration === opt.value
                      ? 'bg-amber-300/25 text-amber-200 font-medium'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Season Preview */}
            <div className="flex items-center rounded-lg bg-white/[0.05] p-0.5">
              {SEASON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeSeason(opt.id)}
                  className={`rounded-md px-2 py-1 transition ${
                    seasonOverride === opt.id
                      ? 'bg-amber-300/25 text-amber-200 font-medium'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Privacy Toggle */}
            <button
              type="button"
              onClick={onTogglePublicSafe}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                publicSafeMode
                  ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                  : 'bg-white/[0.06] text-stone-200 hover:bg-white/[0.12]'
              }`}
              title="一键隐藏 _private 照片与 publicSafe: false 文案并自动补位"
            >
              {publicSafeMode ? <ShieldCheck className="h-3.5 w-3.5" /> : <Shield className="h-3.5 w-3.5" />}
              <span>{publicSafeMode ? '抖音公开版' : '朋友圈完整版'}</span>
            </button>

            {/* Render Quality Toggle */}
            <button
              type="button"
              onClick={onToggleQuality}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                qualityMode === 'ultra'
                  ? 'bg-amber-300/25 text-amber-200 ring-1 ring-amber-300/40'
                  : 'bg-white/[0.06] text-stone-200 hover:bg-white/[0.12]'
              }`}
              title="默认流畅60帧（DPR 1.35）；独显截封面可切至超清（DPR 2.0 + MSAA）"
            >
              <Zap className="h-3.5 w-3.5 text-amber-300" />
              <span>{qualityMode === 'ultra' ? '画质:超清' : '画质:流畅60帧'}</span>
            </button>
          </div>

          {/* Right group: Switches & Exports */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleCountdown}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                countdownEnabled ? 'bg-amber-300/20 text-amber-200' : 'bg-white/[0.05] text-stone-400 hover:text-stone-200'
              }`}
              title="按 Space 时先显示 3-2-1 录屏倒计时"
            >
              <Timer className="h-3.5 w-3.5" />
              <span>倒计时</span>
            </button>

            <button
              type="button"
              onClick={onToggleCinemaBars}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                cinemaBars ? 'bg-amber-300/20 text-amber-200' : 'bg-white/[0.05] text-stone-400 hover:text-stone-200'
              }`}
              title="叠加 2.35:1 上下电影遮幅黑边"
            >
              <Film className="h-3.5 w-3.5" />
              <span>2.35:1</span>
            </button>

            <button
              type="button"
              onClick={onToggleCoverGuide}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                showCoverGuide ? 'bg-amber-300/20 text-amber-200' : 'bg-white/[0.05] text-stone-400 hover:text-stone-200'
              }`}
              title="仅预览可见：3:4 抖音主页封面居中辅助线"
            >
              <Frame className="h-3.5 w-3.5" />
              <span>3:4参考线</span>
            </button>

            <button
              type="button"
              onClick={onToggleBgm}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                bgmEnabled && hasBgm
                  ? 'bg-amber-300/20 text-amber-200'
                  : 'bg-white/[0.05] text-stone-400 hover:text-stone-200'
              }`}
              title={hasBgm ? '播放/静音 public/bgm.mp3' : '在 public/bgm.mp3 放入音频即可本地预览'}
            >
              {bgmEnabled && hasBgm ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{hasBgm ? (bgmEnabled ? '配乐开' : '静音') : '无BGM'}</span>
            </button>

            <span className="mx-0.5 h-4 w-[1px] bg-white/10" />

            <button
              type="button"
              onClick={onEnterCoverFrame}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                isCoverMode
                  ? 'bg-amber-400/30 text-amber-100 ring-1 ring-amber-300/50'
                  : 'bg-white/[0.07] text-amber-100/90 hover:bg-white/[0.14]'
              }`}
              title="一键跳至书桌全景 + 窗外烟花居中构图封面帧"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>封面定格</span>
            </button>

            <button
              type="button"
              onClick={onExportCoverPng}
              className="flex items-center gap-1 rounded-lg bg-white/[0.07] px-2.5 py-1 text-stone-100 hover:bg-white/[0.15] transition"
              title="导出 1920×1080 高清 PNG 封面图"
            >
              <Camera className="h-3.5 w-3.5 text-amber-300" />
              <span>导出PNG</span>
            </button>

            <button
              type="button"
              onClick={onToggleWebMExport}
              className="flex items-center gap-1 rounded-lg bg-amber-500/25 px-2.5 py-1 font-medium text-amber-100 ring-1 ring-amber-400/35 hover:bg-amber-500/35 transition"
              title="优先通过本地 FFmpeg 逐帧渲染无损 1080p60 MP4（无 FFmpeg 时自动回退导出 WebM）"
            >
              <Video className="h-3.5 w-3.5 text-amber-300" />
              <span>导出1080p60视频</span>
            </button>
          </div>
        </div>

        {/* Status / Shortcut footer line */}
        <div className="mt-2 flex items-center justify-between text-[10px] text-stone-400/80">
          <div className="flex items-center gap-2">
            <Clapperboard className="h-3 w-3 text-amber-300/70" />
            <span>
              快捷键：<kbd className="text-stone-200">Space</kbd> 自动巡航（自动隐藏 UI 与鼠标） ·{' '}
              <kbd className="text-stone-200">H</kbd> 隐显控制台 ·{' '}
              <kbd className="text-stone-200">ESC</kbd> 停止 · <kbd className="text-stone-200">F11</kbd> 全屏 ·
              暂停时可拖拽环绕或点击桌面物件聚焦
            </span>
          </div>
          {exportMessage && <span className="font-medium text-amber-300">{exportMessage}</span>}
        </div>
      </div>
    </div>
  );
};
