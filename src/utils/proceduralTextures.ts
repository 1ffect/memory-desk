import * as THREE from 'three';
import type { TicketStubData } from '../data/desk2026';

/** Deterministic seeded PRNG so every procedural texture is stable across renders */
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Smooth rich walnut wood grain (low-frequency silky veins to avoid video compression banding/blocking) */
export function createWalnutTexture(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  // Rich warm dark walnut base
  const baseGrad = ctx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, '#4f3322');
  baseGrad.addColorStop(0.35, '#5a3a26');
  baseGrad.addColorStop(0.7, '#462c1c');
  baseGrad.addColorStop(1, '#543623');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#7c7c7c';
  rCtx.fillRect(0, 0, w, h);

  const rand = createRng(202601);

  // Soft longitudinal wood bands
  for (let i = 0; i < 65; i++) {
    const y = rand() * h;
    const thickness = 4 + rand() * 20;
    const dark = rand() > 0.45;
    ctx.strokeStyle = dark
      ? `rgba(34, 18, 10, ${0.12 + rand() * 0.16})`
      : `rgba(128, 86, 54, ${0.08 + rand() * 0.12})`;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    const waveFreq = 0.004 + rand() * 0.006;
    const waveAmp = 4 + rand() * 14;
    const phase = rand() * Math.PI * 2;
    for (let x = 0; x <= w; x += 24) {
      const yy = y + Math.sin(x * waveFreq + phase) * waveAmp;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();

    rCtx.strokeStyle = dark ? 'rgba(155,155,155,0.18)' : 'rgba(95,95,95,0.16)';
    rCtx.lineWidth = thickness * 0.7;
    rCtx.stroke();
  }

  // Subtle cathedral grain arcs
  for (let k = 0; k < 5; k++) {
    const cx = 140 + rand() * (w - 280);
    const cy = 60 + rand() * (h - 120);
    for (let ring = 1; ring <= 8; ring++) {
      ctx.strokeStyle = `rgba(32, 16, 8, ${0.14 - ring * 0.012})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, ring * 34, ring * 7.5, (rand() - 0.5) * 0.08, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Fine satin pores
  for (let p = 0; p < 340; p++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 18 + rand() * 65;
    ctx.fillStyle = `rgba(26, 13, 7, ${0.08 + rand() * 0.08})`;
    ctx.fillRect(x, y, len, 1.2);
  }

  return {
    map: finalizeTexture(canvas, 1, 1, true),
    roughnessMap: finalizeTexture(roughCanvas, 1, 1, false),
  };
}

/** Charcoal wool felt desk mat texture with gentle woven softness */
export function createFeltTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createRng(202602);

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 40, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, '#2e3036');
  grad.addColorStop(1, '#23252a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft heather wool fibers (gentle, no harsh pixel noise)
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const angle = rand() * Math.PI;
    const len = 4 + rand() * 11;
    const bright = rand() > 0.5;
    ctx.strokeStyle = bright
      ? `rgba(110, 114, 124, ${0.06 + rand() * 0.06})`
      : `rgba(18, 19, 23, ${0.08 + rand() * 0.08})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  // Subtle perimeter stitch line
  ctx.strokeStyle = 'rgba(205, 188, 164, 0.14)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.setLineDash([]);

  return finalizeTexture(canvas, 1, 1, true);
}

/** Warm fine-grain corkboard texture (soft organic flecks, video-codec friendly) */
export function createCorkTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = createRng(202603);

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#a67b56');
  bg.addColorStop(0.5, '#996f4b');
  bg.addColorStop(1, '#8c6342');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Organic cork cells (large/medium soft blobs — clean under H.264/HEVC)
  const palette = ['#b88d67', '#895f3d', '#c19974', '#7a5233', '#aa805b'];
  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 2.5 + rand() * 9;
    const ry = 2 + rand() * 6;
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.18 + rand() * 0.24;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Soft edge vignette around inner cork frame
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, w * 0.62);
  vig.addColorStop(0, 'rgba(255, 224, 182, 0.06)');
  vig.addColorStop(1, 'rgba(42, 24, 12, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  return finalizeTexture(canvas, 1, 1, true);
}

/** Linen bookcloth texture for the hardcover album */
export function createLinenCoverTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5e4337';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(235, 214, 190, 0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 4) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  // Subtle gold embossed border & year stamp
  ctx.strokeStyle = 'rgba(229, 194, 128, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, size - 56, size - 56);

  ctx.fillStyle = 'rgba(234, 203, 146, 0.72)';
  ctx.font = '600 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('MEMORIES · 2026', size / 2, size * 0.48);

  return finalizeTexture(canvas, 1, 1, true);
}

/** Warm matte wall plaster texture for the cozy back wall */
export function createWallPlasterTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = createRng(202604);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#2c2521');
  grad.addColorStop(0.55, '#352c26');
  grad.addColorStop(1, '#251e1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 18 + rand() * 54;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const warm = rand() > 0.5;
    g.addColorStop(0, warm ? 'rgba(92, 74, 58, 0.06)' : 'rgba(18, 14, 12, 0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, 2, 1, true);
}

/** Polaroid paper frame texture with subtle off-white warm tone and handwritten date along the chin */
export function createPolaroidFrameTexture(dateLabel: string, caption?: string): THREE.CanvasTexture {
  const w = 256;
  const h = 304;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#fbf8f2');
  grad.addColorStop(1, '#eee6da');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle paper border inner shadow
  ctx.strokeStyle = 'rgba(155, 138, 118, 0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Handwritten-feel date on bottom chin
  ctx.fillStyle = '#5f5246';
  ctx.font = 'italic 16px "Georgia", "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.fillText(dateLabel, w / 2, h - 22);

  if (caption) {
    ctx.fillStyle = '#8b7b6c';
    ctx.font = '12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(caption.slice(0, 14), w / 2, h - 7);
  }

  return finalizeTexture(canvas, 1, 1, true);
}

/** Serrated vintage ticket stub texture (flight / rail / cinema / concert) */
export function createTicketStubTexture(ticket: TicketStubData): THREE.CanvasTexture {
  const w = 512;
  const h = 224;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Draw rounded ticket body with left & right serrated semicircular notches
  const padX = 14;
  const padY = 12;
  const tw = w - padX * 2;
  const th = h - padY * 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(padX, padY, tw, th, 14);
  ctx.clip();

  // Vintage cream cardstock gradient
  const paper = ctx.createLinearGradient(0, 0, w, h);
  paper.addColorStop(0, '#faf3e6');
  paper.addColorStop(1, '#ede0c9');
  ctx.fillStyle = paper;
  ctx.fillRect(padX, padY, tw, th);

  // Colored header stripe
  ctx.fillStyle = ticket.accentColor;
  ctx.fillRect(padX, padY, tw, 44);

  // Tear-off stub dashed perforation line
  const stubX = w - 134;
  ctx.strokeStyle = 'rgba(80, 62, 46, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(stubX, padY + 46);
  ctx.lineTo(stubX, padY + th - 6);
  ctx.stroke();
  ctx.setLineDash([]);

  // Header text
  ctx.fillStyle = '#fff9f0';
  ctx.font = 'bold 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(ticket.title, padX + 20, padY + 28);

  ctx.textAlign = 'right';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(ticket.date, w - padX - 18, padY + 28);

  // Main route / venue
  ctx.fillStyle = '#2d231c';
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(ticket.routeOrVenue, padX + 20, padY + 98);

  // Subtitle
  ctx.fillStyle = '#6e5a49';
  ctx.font = '16px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(ticket.subtitle, padX + 20, padY + 132);

  // Seat / code badge
  ctx.fillStyle = ticket.accentColor;
  ctx.globalAlpha = 0.14;
  ctx.beginPath();
  ctx.roundRect(padX + 20, padY + 150, 232, 30, 6);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#403025';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText(ticket.seatOrCode, padX + 30, padY + 170);

  // Decorative barcode on right tear-off stub
  const rand = createRng(ticket.id.length * 1337 + 91);
  let bx = stubX + 18;
  for (let i = 0; i < 22; i++) {
    const bw = rand() > 0.55 ? 3.5 : 1.6;
    ctx.fillStyle = '#2c221b';
    ctx.fillRect(bx, padY + 68, bw, 88);
    bx += bw + 2.2;
    if (bx > w - padX - 18) break;
  }

  ctx.fillStyle = '#756252';
  ctx.font = '11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('2026 ARCHIVE', stubX + (w - padX - stubX) / 2, padY + 178);

  ctx.restore();

  // Punch semicircular notches on edges (serrated stamp/ticket feel)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  // Left & right serrated edges
  for (let ny = padY + 26; ny <= padY + th - 20; ny += 22) {
    ctx.beginPath();
    ctx.arc(padX, ny, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w - padX, ny, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Top & bottom perforation punch at stub line
  ctx.beginPath();
  ctx.arc(stubX, padY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(stubX, padY + th, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return finalizeTexture(canvas, 1, 1, true);
}

/** Procedural vintage globe equirectangular texture (muted ocean + warm parchment continents + graticule) */
export function createGlobeTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vintage muted teal-slate ocean
  const ocean = ctx.createLinearGradient(0, 0, 0, h);
  ocean.addColorStop(0, '#2a4654');
  ocean.addColorStop(0.5, '#203847');
  ocean.addColorStop(1, '#264150');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, w, h);

  // Subtle lat/lon graticule lines
  ctx.strokeStyle = 'rgba(218, 198, 162, 0.14)';
  ctx.lineWidth = 1;
  for (let lon = 0; lon <= 12; lon++) {
    const x = (lon / 12) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let lat = 1; lat < 6; lat++) {
    const y = (lat / 6) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Equator accent
  ctx.strokeStyle = 'rgba(232, 192, 126, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  // Simplified stylized continents mapped to equirectangular (lon -180..180 -> x 0..w, lat 90..-90 -> y 0..h)
  const mapPoint = (lon: number, lat: number): [number, number] => [
    ((lon + 180) / 360) * w,
    ((90 - lat) / 180) * h,
  ];

  const drawLand = (coords: Array<[number, number]>, color = '#cbb289') => {
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(92, 68, 42, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    coords.forEach(([lon, lat], idx) => {
      const [x, y] = mapPoint(lon, lat);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  // Eurasia
  drawLand([
    [-10, 38], [5, 48], [28, 70], [72, 72], [135, 68], [168, 62],
    [142, 46], [128, 34], [122, 22], [108, 12], [96, 18], [76, 8],
    [56, 24], [36, 32], [24, 38], [8, 42],
  ], '#cfb68d');

  // Japan & islands
  drawLand([
    [130, 31], [136, 35], [142, 43], [145, 42], [139, 34], [132, 30],
  ], '#d8c29b');

  // Africa
  drawLand([
    [-16, 15], [-6, 35], [32, 31], [50, 11], [40, -12], [28, -33],
    [14, -26], [8, 4], [-10, 5],
  ], '#c4a97d');

  // North America
  drawLand([
    [-165, 65], [-132, 70], [-82, 65], [-56, 48], [-78, 26],
    [-98, 18], [-115, 28], [-125, 48], [-150, 60],
  ], '#ccb38a');

  // South America
  drawLand([
    [-80, 10], [-60, 8], [-35, -8], [-46, -24], [-66, -53],
    [-74, -42], [-80, -8],
  ], '#c7ad82');

  // Australia
  drawLand([
    [114, -22], [134, -12], [153, -26], [146, -38], [128, -34], [114, -33],
  ], '#cfb58b');

  // Greenland / Iceland
  drawLand([
    [-50, 62], [-34, 80], [-18, 76], [-38, 60],
  ], '#d9cab0');

  return finalizeTexture(canvas, 1, 1, true);
}

/** Vinyl LP micro-groove texture with anisotropic sheen highlights */
export function createVinylGrooveTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = '#101114';
  ctx.fillRect(0, 0, size, size);

  // Subtle anisotropic brushed butterfly highlight (gives convincing spinning vinyl reflections)
  for (let angle = 0; angle < Math.PI * 2; angle += 0.04) {
    const sheen = Math.pow(Math.abs(Math.cos(angle * 2 - 0.6)), 6);
    if (sheen > 0.08) {
      ctx.strokeStyle = `rgba(255, 224, 180, ${sheen * 0.14})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(angle) * 76, c + Math.sin(angle) * 76);
      ctx.lineTo(c + Math.cos(angle) * 246, c + Math.sin(angle) * 246);
      ctx.stroke();
    }
  }

  // Concentric fine grooves
  for (let r = 82; r <= 246; r += 2.6) {
    const trackGap = r === 134 || r === 188;
    ctx.strokeStyle = trackGap
      ? 'rgba(255, 232, 200, 0.14)'
      : `rgba(255, 255, 255, ${0.025 + ((r * 7) % 5) * 0.008})`;
    ctx.lineWidth = trackGap ? 1.8 : 0.8;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  return finalizeTexture(canvas, 1, 1, true);
}

/** Latte art surface texture inside the coffee mug */
export function createCoffeeLatteTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const crema = ctx.createRadialGradient(c, c, 12, c, c, c);
  crema.addColorStop(0, '#6e4528');
  crema.addColorStop(0.75, '#4b2a16');
  crema.addColorStop(1, '#2b160a');
  ctx.fillStyle = crema;
  ctx.fillRect(0, 0, size, size);

  // Soft rosetta / heart foam
  ctx.fillStyle = 'rgba(244, 228, 204, 0.85)';
  ctx.beginPath();
  ctx.moveTo(c, c + 36);
  ctx.bezierCurveTo(c - 48, c + 6, c - 46, c - 40, c, c - 14);
  ctx.bezierCurveTo(c + 46, c - 40, c + 48, c + 6, c, c + 36);
  ctx.fill();

  ctx.strokeStyle = 'rgba(244, 228, 204, 0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(c, c, 64, 0.4, 2.7);
  ctx.stroke();

  return finalizeTexture(canvas, 1, 1, true);
}

/** Split-flap mechanical calendar tile texture (half = 'top' | 'bottom' | 'full') */
export function createFlipDigitTexture(
  digit: string,
  half: 'top' | 'bottom' | 'full',
  glowing = false,
): THREE.CanvasTexture {
  const w = 256;
  const h = half === 'full' ? 320 : 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (glowing) {
    grad.addColorStop(0, '#2a2118');
    grad.addColorStop(1, '#1c150f');
  } else {
    grad.addColorStop(0, '#23201e');
    grad.addColorStop(1, '#181513');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle card bezel
  ctx.strokeStyle = glowing ? 'rgba(255, 210, 130, 0.35)' : 'rgba(255, 240, 220, 0.1)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Draw bold typography anchored to full-tile center so top & bottom halves align seamlessly
  ctx.save();
  if (half === 'bottom') {
    ctx.translate(0, -160);
  }
  ctx.fillStyle = glowing ? '#ffdfa0' : '#f3eadb';
  if (glowing) {
    ctx.shadowColor = 'rgba(255, 198, 108, 0.85)';
    ctx.shadowBlur = 18;
  }
  ctx.font = 'bold 224px "JetBrains Mono", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(digit, w / 2, 166);
  ctx.restore();

  // Horizontal split seam shading
  if (half === 'top') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(0, h - 4, w, 4);
  } else if (half === 'bottom') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(0, 0, w, 5);
  } else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, h / 2 - 2.5, w, 5);
  }

  return finalizeTexture(canvas, 1, 1, true);
}

/** Soft radial glow sprite for dust motes, steam puffs, fireflies, and firework sparks */
export function createSoftParticleTexture(innerHex = '#ffffff'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.32, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return finalizeTexture(canvas, 1, 1, true);
}
