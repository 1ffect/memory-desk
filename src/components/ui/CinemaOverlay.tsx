import React from 'react';
import { DESK_2026, getEffectiveGashaponPair, type StationCaption } from '../../data/desk2026';
import { getWindowOpacity, smoothstep } from '../../utils/timeline';

interface CinemaOverlayProps {
  progress: number;
  publicSafeMode: boolean;
  cinemaBars: boolean;
  showCoverGuide: boolean;
  isCoverMode: boolean;
  isCleanRecordingMode: boolean;
  countdown: number | null;
}

export const CinemaOverlay: React.FC<CinemaOverlayProps> = ({
  progress,
  publicSafeMode,
  cinemaBars,
  showCoverGuide,
  isCoverMode,
  isCleanRecordingMode,
  countdown,
}) => {
  // Opening title (0.000 -> 0.068)
  const introAlpha = isCoverMode ? 0 : 1 - smoothstep(0.044, 0.068, progress);

  // Asymmetric rule-of-thirds captions
  const stations: Array<{
    key: string;
    start: number;
    end: number;
    caption: StationCaption;
    extra?: 'vinyl' | 'gashapon';
  }> = [
    { key: 'wall', start: 0.088, end: 0.222, caption: DESK_2026.captions.wall },
    { key: 'album', start: 0.245, end: 0.39, caption: DESK_2026.captions.album },
    { key: 'travel', start: 0.415, end: 0.542, caption: DESK_2026.captions.travel },
    { key: 'monitor', start: 0.562, end: 0.672, caption: DESK_2026.captions.monitor },
    { key: 'vinyl', start: 0.684, end: 0.75, caption: DESK_2026.captions.vinyl, extra: 'vinyl' },
    { key: 'gashapon', start: 0.76, end: 0.834, caption: DESK_2026.captions.gashapon, extra: 'gashapon' },
    { key: 'calendar', start: 0.844, end: 0.908, caption: DESK_2026.captions.calendar },
  ];

  const gashaponPair = getEffectiveGashaponPair(publicSafeMode);
  const outroAlpha = isCoverMode ? 1 : smoothstep(0.922, 0.952, progress);
  const displayName = publicSafeMode ? DESK_2026.profile.publicName : DESK_2026.profile.name;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {/* Optional 2.35:1 Cinema Letterbox Bars */}
      <div
        className="absolute inset-x-0 top-0 bg-[#040406] transition-all duration-500 ease-out"
        style={{ height: cinemaBars ? '12.1%' : '0%' }}
      />
      <div
        className="absolute inset-x-0 bottom-0 bg-[#040406] transition-all duration-500 ease-out"
        style={{ height: cinemaBars ? '12.1%' : '0%' }}
      />

      {/* Preview-Only 3:4 Douyin Profile Cover Safe-Zone Reference Lines (strictly hidden during Space cruise!) */}
      {showCoverGuide && !isCleanRecordingMode && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="h-full border-x border-dashed border-amber-300/65 bg-amber-300/[0.02] relative"
            style={{ width: '42.1875%' }} // 3/4 ratio inside 16:9 viewport = (3/4)/(16/9) = 27/64 = 42.1875%
          >
            <span className="absolute top-3 left-1/2 -translate-x-1/2 rounded bg-black/65 px-2.5 py-0.5 text-[11px] font-mono tracking-wider text-amber-200/90">
              3:4 抖音主页封面居中参考区（导出与录屏自动隐藏）
            </span>
          </div>
        </div>
      )}

      {/* === 1. OPENING ESTABLISHING TITLE === */}
      {introAlpha > 0.01 && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center px-8"
          style={{
            opacity: introAlpha,
            transform: `translateY(${(1 - introAlpha) * -10}px)`,
          }}
        >
          <p className="mb-3 font-mono text-[clamp(11px,1.15vw,16px)] tracking-[0.34em] text-amber-200/90 cinema-text-shadow">
            YEAR IN REVIEW · 2026
          </p>
          <h1 className="font-serif text-[clamp(28px,3.6vw,58px)] font-semibold tracking-[0.08em] text-[#fcf6ee] cinema-title-shadow">
            {DESK_2026.profile.filmTitle}
          </h1>
          <p className="mt-4 text-[clamp(13px,1.25vw,19px)] tracking-[0.14em] text-[#f4e8d8]/80 cinema-text-shadow">
            {DESK_2026.profile.filmSubtitle}
          </p>
        </div>
      )}

      {/* === 2. ASYMMETRIC RULE-OF-THIRDS STATION SUBTITLES === */}
      {!isCoverMode &&
        stations.map((item) => {
          const alpha = getWindowOpacity(progress, item.start, item.end, 0.016);
          if (alpha <= 0.01) return null;

          const isLeft = item.caption.align === 'left';
          const subtitleText =
            (publicSafeMode && item.caption.publicSubtitle) || item.caption.subtitle;

          return (
            <div
              key={item.key}
              className={`absolute top-1/2 -translate-y-1/2 max-w-[38%] ${
                isLeft ? 'left-[6.8%] text-left' : 'right-[6.8%] text-right'
              }`}
              style={{
                opacity: alpha,
                transform: `translateY(calc(-50% + ${(1 - alpha) * 10}px))`,
              }}
            >
              <div
                className={`mb-2 inline-flex items-center gap-2 font-mono text-[clamp(10px,0.95vw,14px)] font-semibold tracking-[0.2em] text-amber-200/95 cinema-text-shadow ${
                  isLeft ? '' : 'flex-row-reverse'
                }`}
              >
                <span className="h-[1px] w-5 bg-amber-300/75" />
                <span>{item.caption.tag}</span>
              </div>

              <h2 className="font-serif text-[clamp(21px,2.45vw,38px)] font-semibold leading-snug text-[#fdf8f0] cinema-text-shadow">
                {item.caption.title}
              </h2>

              <p className="mt-2.5 text-[clamp(14px,1.35vw,21px)] leading-relaxed text-[#f6ecde]/92 cinema-text-shadow">
                {subtitleText}
              </p>

              {/* Vinyl Track & Lyric Detail */}
              {item.extra === 'vinyl' && (
                <div className="mt-5 space-y-1.5 border-l-2 border-amber-300/65 pl-3.5 text-left">
                  <p className="text-[clamp(13px,1.25vw,19px)] font-semibold text-amber-200 cinema-text-shadow">
                    {DESK_2026.annualSong.title}{' '}
                    <span className="ml-2 font-mono text-[0.78em] font-normal text-amber-100/75">
                      {DESK_2026.annualSong.playCountLabel}
                    </span>
                  </p>
                  <p className="font-serif italic text-[clamp(12px,1.12vw,17px)] text-[#f5e7d2]/88 cinema-text-shadow">
                    {publicSafeMode ? DESK_2026.annualSong.publicLyric : DESK_2026.annualSong.lyric}
                  </p>
                </div>
              )}

              {/* Gashapon Highlight & Honest Regret Paired Notes */}
              {item.extra === 'gashapon' && (
                <div className="mt-4 space-y-2.5 text-left">
                  <div className="rounded-xl border border-amber-300/25 bg-[#1b140e]/55 px-4 py-3 backdrop-blur-sm">
                    <div className="flex items-center justify-between text-[clamp(11px,0.9vw,13px)] font-semibold text-amber-300">
                      <span>✦ {gashaponPair.highlight.badge}</span>
                      <span className="font-mono font-normal text-amber-100/60">
                        {gashaponPair.highlight.subtext}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[clamp(12px,1.12vw,17px)] leading-relaxed text-[#fbf3e6]">
                      {gashaponPair.highlight.text}
                    </p>
                  </div>

                  <div className="rounded-xl border border-rose-200/20 bg-[#191418]/55 px-4 py-3 backdrop-blur-sm">
                    <div className="flex items-center justify-between text-[clamp(11px,0.9vw,13px)] font-semibold text-rose-200/90">
                      <span>○ {gashaponPair.regret.badge}</span>
                      <span className="font-mono font-normal text-rose-100/55">
                        {gashaponPair.regret.subtext}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[clamp(12px,1.12vw,17px)] leading-relaxed text-[#f7eee8]/95">
                      {gashaponPair.regret.text}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}

      {/* === 3. FINALE 2027 OUTRO LOCKUP (or Cover Shot Centered Lockup) === */}
      {outroAlpha > 0.01 &&
        (isCoverMode ? (
          <div
            className="absolute inset-0 flex flex-col items-center justify-between py-[14%] text-center"
            style={{ opacity: outroAlpha }}
          >
            <div>
              <p className="font-mono text-[clamp(13px,1.4vw,22px)] font-semibold tracking-[0.34em] text-amber-300 cinema-text-shadow">
                2026 → 2027
              </p>
              <h1 className="mt-2 font-serif text-[clamp(32px,4.4vw,72px)] font-bold tracking-[0.12em] text-[#fff9f0] cinema-title-shadow">
                我的记忆书桌
              </h1>
              <p className="mt-3 text-[clamp(14px,1.45vw,22px)] tracking-[0.26em] text-[#faeee0]/90 cinema-text-shadow">
                {DESK_2026.profile.keywords.join(' · ')}
              </p>
            </div>
            <p className="font-serif text-[clamp(12px,1.25vw,19px)] tracking-[0.16em] text-[#f7e9d4]/86 cinema-text-shadow">
              {DESK_2026.outro.signaturePrefix}
              {displayName}
            </p>
          </div>
        ) : (
          <div
            className="absolute right-[7.5%] top-1/2 -translate-y-1/2 max-w-[40%] text-right"
            style={{
              opacity: outroAlpha,
              transform: `translateY(calc(-50% + ${(1 - outroAlpha) * 12}px))`,
            }}
          >
            <p className="font-mono text-[clamp(13px,1.35vw,21px)] font-semibold tracking-[0.32em] text-amber-300/95 cinema-text-shadow">
              2026 → 2027
            </p>
            <h2 className="mt-2 font-serif text-[clamp(26px,3.2vw,52px)] font-bold tracking-[0.12em] text-[#fff9f0] cinema-title-shadow">
              {DESK_2026.profile.keywords.join(' · ')}
            </h2>
            <p className="mt-4 text-[clamp(14px,1.35vw,21px)] leading-relaxed text-[#f8eee0]/92 cinema-text-shadow">
              {publicSafeMode ? DESK_2026.outro.publicWishLine : DESK_2026.outro.wishLine}
            </p>
            <p className="mt-6 font-mono text-[clamp(11px,1.08vw,17px)] tracking-[0.08em] text-amber-200/88 cinema-text-shadow">
              {DESK_2026.outro.compactSummary}
            </p>
            <p className="mt-2 font-serif italic text-[clamp(13px,1.22vw,19px)] text-[#f5e8d6]/85 cinema-text-shadow">
              {DESK_2026.outro.signaturePrefix}
              {displayName}
            </p>
          </div>
        ))}

      {/* === 4. MINIMALIST TRANSLUCENT 3-2-1 RECORDING COUNTDOWN === */}
      {countdown !== null && countdown > 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/20">
          <div className="font-mono text-[clamp(72px,10vw,148px)] font-light text-[#fff6e6]/90 cinema-title-shadow">
            {countdown}
          </div>
          <p className="mt-2 font-mono text-xs tracking-[0.28em] text-amber-200/80 cinema-text-shadow">
            PREPARING ONE-TAKE CRUISE · PRESS ESC TO CANCEL
          </p>
        </div>
      )}
    </div>
  );
};
