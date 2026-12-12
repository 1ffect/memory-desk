import { DESK_2026, getEffectiveGashaponPair, type StationCaption } from '../data/desk2026';
import { getWindowOpacity, smoothstep } from './timeline';

export interface OverlayRenderState {
  progress: number;
  publicSafeMode: boolean;
  cinemaBars: boolean;
  isCoverShot?: boolean;
}

/** Word-wrap helper for Chinese & Latin mixed lines on Canvas 2D */
function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Draws the exact cinematic titles, asymmetric rule-of-thirds station subtitles,
 * vinyl lyric card, gashapon highlight & regret pair, finale 2027 outro lockup,
 * and optional 2.35:1 cinema letterbox bars onto an offscreen 1920×1080 Canvas.
 * Used by both 1080p60 WebM export and HD PNG cover export so NO text is ever lost!
 */
export function drawCinemaOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: OverlayRenderState,
): void {
  const { progress, publicSafeMode, cinemaBars, isCoverShot } = state;

  // Optional 2.35:1 letterbox bars (on 16:9 1920x1080 -> 2.35:1 visible height is 817px -> 131px top/bottom)
  if (cinemaBars) {
    const barH = Math.round(h * 0.121);
    ctx.fillStyle = '#040406';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }

  const drawShadowText = (
    text: string,
    x: number,
    y: number,
    font: string,
    color: string,
    align: CanvasTextAlign = 'left',
  ) => {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  // === 1. OPENING ESTABLISHING TITLE (0.000 -> 0.068) ===
  const introAlpha = isCoverShot ? 0 : 1 - smoothstep(0.044, 0.068, progress);
  if (introAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = introAlpha;
    const centerX = w / 2;
    const centerY = h * 0.48;

    drawShadowText(
      'YEAR IN REVIEW · 2026',
      centerX,
      centerY - 56,
      '600 22px "JetBrains Mono", monospace',
      'rgba(247, 206, 138, 0.92)',
      'center',
    );
    drawShadowText(
      DESK_2026.profile.filmTitle,
      centerX,
      centerY + 12,
      '600 66px "Noto Serif SC", "Songti SC", Georgia, serif',
      '#fbf5ec',
      'center',
    );
    drawShadowText(
      DESK_2026.profile.filmSubtitle,
      centerX,
      centerY + 68,
      '400 24px "PingFang SC", "Microsoft YaHei", sans-serif',
      'rgba(245, 234, 218, 0.78)',
      'center',
    );
    ctx.restore();
  }

  // === 2. ASYMMETRIC RULE-OF-THIRDS STATION CAPTIONS ===
  const stationEntries: Array<{ start: number; end: number; caption: StationCaption; extraVinyl?: boolean; extraGashapon?: boolean }> = [
    { start: 0.088, end: 0.222, caption: DESK_2026.captions.wall },
    { start: 0.245, end: 0.39, caption: DESK_2026.captions.album },
    { start: 0.415, end: 0.542, caption: DESK_2026.captions.travel },
    { start: 0.562, end: 0.672, caption: DESK_2026.captions.monitor },
    { start: 0.684, end: 0.75, caption: DESK_2026.captions.vinyl, extraVinyl: true },
    { start: 0.76, end: 0.834, caption: DESK_2026.captions.gashapon, extraGashapon: true },
    { start: 0.844, end: 0.908, caption: DESK_2026.captions.calendar },
  ];

  if (!isCoverShot) {
    for (const item of stationEntries) {
      const alpha = getWindowOpacity(progress, item.start, item.end, 0.016);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      const isLeft = item.caption.align === 'left';
      const anchorX = isLeft ? w * 0.07 : w * 0.93;
      const align: CanvasTextAlign = isLeft ? 'left' : 'right';
      const baseY = item.extraGashapon ? h * 0.34 : h * 0.46;
      const maxW = w * 0.37;

      // Subtle golden tag line
      drawShadowText(
        item.caption.tag,
        anchorX,
        baseY - 46,
        '600 18px "JetBrains Mono", "PingFang SC", sans-serif',
        'rgba(247, 204, 134, 0.94)',
        align,
      );

      // Main section heading
      drawShadowText(
        item.caption.title,
        anchorX,
        baseY + 8,
        '600 46px "Noto Serif SC", "PingFang SC", serif',
        '#fcf6ed',
        align,
      );

      // Enlarged readable one-line/wrapped subtitle
      const subText = (publicSafeMode && item.caption.publicSubtitle) || item.caption.subtitle;
      ctx.font = '400 26px "PingFang SC", "Microsoft YaHei", sans-serif';
      const lines = wrapTextLines(ctx, subText, maxW);
      lines.forEach((line, lIdx) => {
        drawShadowText(
          line,
          anchorX,
          baseY + 62 + lIdx * 38,
          '400 26px "PingFang SC", "Microsoft YaHei", sans-serif',
          'rgba(246, 236, 222, 0.9)',
          align,
        );
      });

      // Vinyl annual song detail
      if (item.extraVinyl) {
        const songY = baseY + 62 + lines.length * 38 + 38;
        drawShadowText(
          `${DESK_2026.annualSong.title}  ·  ${DESK_2026.annualSong.playCountLabel}`,
          anchorX,
          songY,
          '600 24px "PingFang SC", "Microsoft YaHei", sans-serif',
          '#ffd68d',
          align,
        );
        const lyric = publicSafeMode ? DESK_2026.annualSong.publicLyric : DESK_2026.annualSong.lyric;
        ctx.font = 'italic 22px "Noto Serif SC", Georgia, serif';
        const lLines = wrapTextLines(ctx, lyric, maxW);
        lLines.forEach((ll, idx) => {
          drawShadowText(
            ll,
            anchorX,
            songY + 36 + idx * 32,
            'italic 22px "Noto Serif SC", Georgia, serif',
            'rgba(245, 230, 208, 0.86)',
            align,
          );
        });
      }

      // Gashapon Highlight & Honest Regret dual editorial notes
      if (item.extraGashapon) {
        const pair = getEffectiveGashaponPair(publicSafeMode);
        const cardX = anchorX;
        let curY = baseY + 62 + lines.length * 38 + 26;
        const cardW = Math.min(620, w * 0.36);

        const drawQuoteBlock = (
          badge: string,
          text: string,
          subtext: string,
          accent: string,
          bgCol: string,
        ) => {
          ctx.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif';
          const qLines = wrapTextLines(ctx, text, cardW - 44);
          const blockH = 74 + qLines.length * 32;

          ctx.fillStyle = bgCol;
          ctx.beginPath();
          ctx.roundRect(cardX, curY, cardW, blockH, 14);
          ctx.fill();

          ctx.fillStyle = accent;
          ctx.fillRect(cardX, curY + 14, 4, blockH - 28);

          drawShadowText(
            badge,
            cardX + 22,
            curY + 32,
            '600 17px "PingFang SC", sans-serif',
            accent,
            'left',
          );
          qLines.forEach((ql, qIdx) => {
            drawShadowText(
              ql,
              cardX + 22,
              curY + 64 + qIdx * 32,
              '400 22px "PingFang SC", "Microsoft YaHei", sans-serif',
              '#faf3e8',
              'left',
            );
          });
          drawShadowText(
            subtext,
            cardX + 22,
            curY + blockH - 14,
            '400 15px "JetBrains Mono", "PingFang SC", sans-serif',
            'rgba(235, 222, 205, 0.68)',
            'left',
          );

          curY += blockH + 18;
        };

        drawQuoteBlock(
          `✦ ${pair.highlight.badge}`,
          pair.highlight.text,
          pair.highlight.subtext,
          '#f6c677',
          'rgba(28, 22, 16, 0.56)',
        );
        drawQuoteBlock(
          `○ ${pair.regret.badge}`,
          pair.regret.text,
          pair.regret.subtext,
          '#d8a49c',
          'rgba(24, 20, 24, 0.56)',
        );
      }

      ctx.restore();
    }
  }

  // === 3. FINALE 2027 OUTRO LOCKUP (or Cover Shot Title Lockup) ===
  const outroAlpha = isCoverShot ? 1 : smoothstep(0.922, 0.952, progress);
  if (outroAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = outroAlpha;

    if (isCoverShot) {
      // Centered iconic cover lockup (compatible with both 16:9 and 3:4 center crop!)
      const cx = w / 2;
      drawShadowText(
        '2026 → 2027',
        cx,
        h * 0.22,
        '600 28px "JetBrains Mono", monospace',
        '#f8cb80',
        'center',
      );
      drawShadowText(
        '我的记忆书桌',
        cx,
        h * 0.305,
        '700 84px "Noto Serif SC", Georgia, serif',
        '#fff9f0',
        'center',
      );
      drawShadowText(
        DESK_2026.profile.keywords.join('  ·  '),
        cx,
        h * 0.368,
        '500 28px "PingFang SC", sans-serif',
        'rgba(250, 238, 220, 0.9)',
        'center',
      );
      drawShadowText(
        `${DESK_2026.outro.signaturePrefix}${publicSafeMode ? DESK_2026.profile.publicName : DESK_2026.profile.name}`,
        cx,
        h * 0.87,
        '400 24px "Noto Serif SC", serif',
        'rgba(248, 234, 212, 0.86)',
        'center',
      );
    } else {
      // Right-aligned cinematic finale outro while 3D fireworks bloom on the left window sky!
      const rx = w * 0.92;
      const baseY = h * 0.42;

      drawShadowText(
        '2026  →  2027',
        rx,
        baseY - 56,
        '600 26px "JetBrains Mono", monospace',
        '#f9cb80',
        'right',
      );

      // Annual Keywords
      drawShadowText(
        DESK_2026.profile.keywords.join('  ·  '),
        rx,
        baseY + 8,
        '700 62px "Noto Serif SC", Georgia, serif',
        '#fff9f0',
        'right',
      );

      const wish = publicSafeMode ? DESK_2026.outro.publicWishLine : DESK_2026.outro.wishLine;
      ctx.font = '400 26px "PingFang SC", "Microsoft YaHei", sans-serif';
      const wLines = wrapTextLines(ctx, wish, w * 0.38);
      wLines.forEach((wl, idx) => {
        drawShadowText(
          wl,
          rx,
          baseY + 68 + idx * 38,
          '400 26px "PingFang SC", "Microsoft YaHei", sans-serif',
          'rgba(248, 238, 224, 0.92)',
          'right',
        );
      });

      const footY = baseY + 68 + wLines.length * 38 + 44;
      drawShadowText(
        DESK_2026.outro.compactSummary,
        rx,
        footY,
        '500 21px "JetBrains Mono", "PingFang SC", sans-serif',
        'rgba(247, 206, 140, 0.86)',
        'right',
      );
      drawShadowText(
        `${DESK_2026.outro.signaturePrefix}${publicSafeMode ? DESK_2026.profile.publicName : DESK_2026.profile.name}`,
        rx,
        footY + 42,
        'italic 24px "Noto Serif SC", Georgia, serif',
        'rgba(245, 234, 218, 0.84)',
        'right',
      );
    }

    ctx.restore();
  }
}
