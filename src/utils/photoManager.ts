import * as THREE from 'three';
import { photoManifest, type DiscoveredPhoto, type PhotoCategory } from 'virtual:photo-manifest';
import { DESK_2026 } from '../data/desk2026';
import { createRng } from './proceduralTextures';

export interface LoadedPhoto {
  id: string;
  category: PhotoCategory;
  filename: string;
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  aspect: number; // width / height
  date: string;
  caption: string;
  publicSafe: boolean;
  isPlaceholder: boolean;
}

export interface PhotoCollection {
  wall: LoadedPhoto[];
  daily: LoadedPhoto[];
  travel: LoadedPhoto[];
  work: LoadedPhoto[];
  album: LoadedPhoto[];
  hasBgm: boolean;
  totalRealCount: number;
  dispose: () => void;
}

const MAX_EDGE_BY_CATEGORY: Record<PhotoCategory, number> = {
  wall: 512,
  daily: 1200,
  travel: 1200,
  work: 1200,
  album: 1200,
};

const TARGET_PLACEHOLDER_COUNTS: Record<PhotoCategory, number> = {
  wall: 30,
  daily: 20,
  travel: 12,
  work: 10,
  album: 1,
};

interface PaletteSet {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  accent: string;
  dark: string;
  light: string;
}

const CURATED_PALETTES: PaletteSet[] = [
  { skyTop: '#24304a', skyMid: '#8a5d6f', skyBot: '#ebb086', accent: '#ffd39b', dark: '#1e1b24', light: '#fff2dd' },
  { skyTop: '#1c3342', skyMid: '#4c757e', skyBot: '#d9c2a3', accent: '#f3d19c', dark: '#17232b', light: '#f8efe2' },
  { skyTop: '#3e2d39', skyMid: '#a15a56', skyBot: '#f0b886', accent: '#ffe1b5', dark: '#291b22', light: '#fff0dc' },
  { skyTop: '#16253b', skyMid: '#2d4e72', skyBot: '#8cb0cc', accent: '#f9d48b', dark: '#111a28', light: '#eaf2fa' },
  { skyTop: '#363b2d', skyMid: '#76825c', skyBot: '#e3d2ab', accent: '#f7c978', dark: '#23281d', light: '#faf3e3' },
  { skyTop: '#31232e', skyMid: '#734d5b', skyBot: '#d99e8f', accent: '#ffd6c2', dark: '#221720', light: '#fdeee8' },
  { skyTop: '#28363d', skyMid: '#566d70', skyBot: '#d6ae83', accent: '#f4cc92', dark: '#1a2328', light: '#f6eadc' },
  { skyTop: '#1e1f33', skyMid: '#4c4668', skyBot: '#c78c8e', accent: '#ffcf9e', dark: '#141524', light: '#f9ece6' },
];

type PlaceholderTheme =
  | 'sunsetMountain'
  | 'oceanHorizon'
  | 'cityTwilight'
  | 'cafeOverhead'
  | 'springBlossom'
  | 'rainyWindow'
  | 'autumnGinkgo'
  | 'snowyPine'
  | 'foodTable'
  | 'workStudio'
  | 'albumArt';

const WALL_CAPTIONS = [
  '春日樱花堤', '雨后橘子海', '街角烘焙坊', '山顶日出', '深夜热可可', '旧书店窗边',
  '初夏单车', '云端航拍', '猫与午后光', '海风与灯塔', '晚霞倒影', '城市天台',
  '私密聚会 · 笑到失焦', '秋日银杏大道', '雨夜霓虹', '林间木屋', '列车窗外', '微醺小酒馆',
  '私人备忘 · 深夜自拍', '露营篝火', '山谷晨雾', '艺术展光影', '晴空风筝', '冬日暖阳',
  '湖畔倒影', '手冲咖啡馆', '私藏合影 · 纪念日', '老街青石板', '初雪松枝', '跨年夜烟火',
];

const DAILY_CAPTIONS = [
  '手冲耶加雪菲', '周末早午餐', '阳台落日', '雨天窗玻璃', '巷口热拉面',
  '深夜煮茶', '楼下橘猫', '刚出炉可颂', '午休读完半本', '晚风散步 5km',
  '私密日常 · 凌乱书桌', '自制提拉米苏', '落叶踩上去脆脆的', '傍晚六点的云', '热红酒与电影',
  '雨停后的彩虹', '私人日记页', '超市采购小推车', '暖气片旁发呆', '年末整理旧物',
];

const TRAVEL_CAPTIONS = [
  '关西古巷暮色', '洱海环湖日落', '跨海渡轮尾浪', '雪国列车站台', '老城檐角金光', '高山湖泊晨雾',
  '海崖灯塔守望', '私藏返乡车窗', '夜幕港湾渔火', '盘山公路晚风', '秋山红叶步道', '星空营地帐篷',
];

const WORK_CAPTIONS = [
  '2026 核心架构重构', '空间设计系统 v2.4', '数据可视化原型', '夜间灵感草图集', '交互动效实验',
  '年度复盘指标看板', '内部机密架构图', '字体排版探索', '3D 渲染管线调优', '独立产品上线日',
];

function drawPlaceholderScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: PlaceholderTheme,
  palette: PaletteSet,
  seed: number,
  caption: string,
  date: string,
  isPrivate: boolean,
) {
  const rand = createRng(seed);

  // Soft painterly sky / backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, palette.skyTop);
  bg.addColorStop(0.55, palette.skyMid);
  bg.addColorStop(1, palette.skyBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (theme === 'sunsetMountain') {
    // Low sun glow
    const sx = w * (0.3 + rand() * 0.4);
    const sy = h * 0.44;
    const sunG = ctx.createRadialGradient(sx, sy, 4, sx, sy, w * 0.34);
    sunG.addColorStop(0, palette.light);
    sunG.addColorStop(0.28, palette.accent);
    sunG.addColorStop(1, 'rgba(255,210,160,0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, w, h);

    // 3 atmospheric mountain layers
    for (let layer = 0; layer < 3; layer++) {
      const baseY = h * (0.56 + layer * 0.13);
      ctx.fillStyle = layer === 2 ? palette.dark : layer === 1 ? palette.skyTop : palette.skyMid;
      ctx.globalAlpha = 0.55 + layer * 0.22;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += w / 16) {
        const ridge =
          Math.sin(x * 0.012 + layer * 2.1 + seed) * (h * 0.08) +
          Math.cos(x * 0.027 - layer + seed * 0.5) * (h * 0.04);
        ctx.lineTo(x, baseY - ridge);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'oceanHorizon') {
    const horizon = h * 0.54;
    const sx = w * (0.38 + rand() * 0.24);
    const sun = ctx.createRadialGradient(sx, horizon - h * 0.08, 2, sx, horizon - h * 0.08, w * 0.28);
    sun.addColorStop(0, palette.light);
    sun.addColorStop(0.24, palette.accent);
    sun.addColorStop(1, 'rgba(255,220,170,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, horizon);

    // Sea surface
    const sea = ctx.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, palette.skyMid);
    sea.addColorStop(1, palette.dark);
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Shimmering water reflection bands
    for (let i = 0; i < 24; i++) {
      const t = i / 24;
      const ry = horizon + 6 + t * (h - horizon - 14);
      const rw = (1 - t * 0.4) * w * (0.06 + rand() * 0.16);
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = 0.45 * (1 - t * 0.65);
      ctx.fillRect(sx - rw / 2 + (rand() - 0.5) * 14, ry, rw, 2.5);
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'cityTwilight') {
    const horizon = h * 0.62;
    // Soft cloud wisps
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = 'rgba(255, 224, 195, 0.14)';
      ctx.beginPath();
      ctx.ellipse(w * (0.2 + c * 0.24), h * (0.22 + (c % 2) * 0.1), w * 0.22, h * 0.04, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Skyline silhouettes
    ctx.fillStyle = palette.dark;
    let bx = 0;
    while (bx < w) {
      const bw = w * (0.055 + rand() * 0.08);
      const bh = h * (0.14 + rand() * 0.34);
      const by = h - bh;
      ctx.fillRect(bx, by, bw - 2, bh);
      // Warm glowing windows
      ctx.fillStyle = palette.accent;
      for (let wy = by + 10; wy < h - 14; wy += 12) {
        for (let wx = bx + 6; wx < bx + bw - 10; wx += 9) {
          if (rand() > 0.58) {
            ctx.globalAlpha = 0.45 + rand() * 0.45;
            ctx.fillRect(wx, wy, 4, 6);
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = palette.dark;
      bx += bw;
    }
    // Horizon mist
    const mist = ctx.createLinearGradient(0, horizon - 30, 0, h);
    mist.addColorStop(0, 'rgba(255,205,155,0)');
    mist.addColorStop(1, 'rgba(255,190,135,0.18)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, horizon - 30, w, h - horizon + 30);
  } else if (theme === 'cafeOverhead' || theme === 'foodTable') {
    // Warm editorial tabletop backdrop
    const table = ctx.createLinearGradient(0, 0, w, h);
    table.addColorStop(0, '#78553d');
    table.addColorStop(1, '#4c3222');
    ctx.fillStyle = table;
    ctx.fillRect(0, 0, w, h);

    // Diagonal afternoon sunlight rays
    ctx.fillStyle = 'rgba(255, 224, 174, 0.12)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(w * (-0.1 + i * 0.3), 0);
      ctx.lineTo(w * (0.06 + i * 0.3), 0);
      ctx.lineTo(w * (0.42 + i * 0.3), h);
      ctx.lineTo(w * (0.26 + i * 0.3), h);
      ctx.closePath();
      ctx.fill();
    }

    // Ceramic plate / cup composition
    const cx = w * 0.48;
    const cy = h * 0.52;
    const rad = Math.min(w, h) * 0.25;
    ctx.fillStyle = 'rgba(22, 12, 6, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx + 12, cy + 16, rad * 1.12, rad * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#efe5d6';
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme === 'cafeOverhead' ? '#5c361d' : '#d58c56';
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.74, 0, Math.PI * 2);
    ctx.fill();

    // Accent pastry / foam heart
    ctx.fillStyle = '#f8efe2';
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Small side spoon or napkin corner
    ctx.fillStyle = 'rgba(235, 222, 204, 0.28)';
    ctx.fillRect(w * 0.06, h * 0.68, w * 0.24, h * 0.26);
  } else if (theme === 'springBlossom') {
    // Diagonal dark ink branch
    ctx.strokeStyle = '#3b282c';
    ctx.lineWidth = Math.max(4, w * 0.015);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, h * 0.28);
    ctx.quadraticCurveTo(w * 0.45, h * 0.34, w * 0.88, h * 0.62);
    ctx.stroke();

    // Soft blossom petal clusters
    for (let i = 0; i < 36; i++) {
      const px = rand() * w;
      const py = h * 0.14 + rand() * h * 0.7;
      const pr = 5 + rand() * (w * 0.042);
      ctx.fillStyle = rand() > 0.35 ? '#ffd6de' : '#fff2f4';
      ctx.globalAlpha = 0.35 + rand() * 0.5;
      ctx.beginPath();
      ctx.ellipse(px, py, pr, pr * 0.65, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'rainyWindow') {
    // Moody night bokeh orbs
    const bokehColors = ['#ffbe76', '#ff8c69', '#82ccdd', '#f8efba', '#f3a683'];
    for (let i = 0; i < 26; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 10 + rand() * (Math.min(w, h) * 0.12);
      const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
      const col = bokehColors[Math.floor(rand() * bokehColors.length)];
      g.addColorStop(0, col);
      g.addColorStop(0.75, col + '55');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.4 + rand() * 0.4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Raindrop streaks
    ctx.strokeStyle = 'rgba(235, 244, 255, 0.22)';
    ctx.lineWidth = 1.5;
    for (let d = 0; d < 20; d++) {
      const x = rand() * w;
      const y = rand() * h * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y + 18 + rand() * 35);
      ctx.stroke();
    }
  } else if (theme === 'autumnGinkgo') {
    // Golden sunlit wash
    const glow = ctx.createRadialGradient(w * 0.72, h * 0.22, 8, w * 0.72, h * 0.22, w * 0.65);
    glow.addColorStop(0, 'rgba(255, 224, 140, 0.65)');
    glow.addColorStop(1, 'rgba(255, 160, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    const leafCols = ['#f4be55', '#e28839', '#c95335', '#ffd77a'];
    for (let i = 0; i < 34; i++) {
      const lx = rand() * w;
      const ly = rand() * h;
      const lr = 8 + rand() * (w * 0.045);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = leafCols[Math.floor(rand() * leafCols.length)];
      ctx.globalAlpha = 0.45 + rand() * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, lr, -Math.PI * 0.75, -Math.PI * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'snowyPine') {
    // Pale winter moon
    ctx.fillStyle = '#f2f6ff';
    ctx.beginPath();
    ctx.arc(w * 0.74, h * 0.24, Math.min(w, h) * 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Snow hills
    ctx.fillStyle = '#c8d6e6';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.quadraticCurveTo(w * 0.4, h * 0.62, w, h * 0.76);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Stylized pine trees
    for (let t = 0; t < 7; t++) {
      const tx = w * (0.1 + t * 0.14 + (rand() - 0.5) * 0.04);
      const ty = h * (0.68 + (t % 2) * 0.08);
      const th = h * (0.2 + rand() * 0.18);
      ctx.fillStyle = t % 2 === 0 ? '#1b2c3b' : '#2a4154';
      ctx.beginPath();
      ctx.moveTo(tx, ty - th);
      ctx.lineTo(tx - th * 0.28, ty);
      ctx.lineTo(tx + th * 0.28, ty);
      ctx.closePath();
      ctx.fill();
    }

    // Snowflakes
    ctx.fillStyle = '#ffffff';
    for (let s = 0; s < 42; s++) {
      ctx.globalAlpha = 0.35 + rand() * 0.55;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 1.5 + rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'workStudio') {
    // Clean dark creative workstation UI card mockup
    ctx.fillStyle = '#14171f';
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.8, h * 0.2, 10, w * 0.8, h * 0.2, w * 0.65);
    glow.addColorStop(0, 'rgba(240, 179, 102, 0.24)');
    glow.addColorStop(1, 'rgba(20, 23, 31, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 24; y < h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Card frame & chart wave
    ctx.fillStyle = 'rgba(255, 248, 238, 0.06)';
    ctx.beginPath();
    ctx.roundRect(w * 0.08, h * 0.12, w * 0.84, h * 0.72, 16);
    ctx.fill();

    // Accent sparkline
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const px = w * 0.14 + (i / 14) * (w * 0.72);
      const py = h * 0.62 - Math.sin(i * 0.6 + seed) * h * 0.14 - (i / 14) * h * 0.18;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Header bars & title
    ctx.fillStyle = palette.accent;
    ctx.fillRect(w * 0.14, h * 0.21, w * 0.16, 6);
    ctx.fillStyle = '#f4ece1';
    ctx.font = `600 ${Math.round(h * 0.072)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(caption, w * 0.14, h * 0.34);

    ctx.fillStyle = 'rgba(244, 236, 225, 0.55)';
    ctx.font = `${Math.round(h * 0.044)}px "JetBrains Mono", monospace`;
    ctx.fillText(`ARCHIVE // ${date}`, w * 0.14, h * 0.76);
  } else if (theme === 'albumArt') {
    // Deep celestial vinyl cover artwork
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.44, 18, w * 0.5, h * 0.5, w * 0.68);
    grad.addColorStop(0, '#364d7a');
    grad.addColorStop(0.5, '#19223c');
    grad.addColorStop(1, '#090c18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Orbital golden arcs
    ctx.strokeStyle = 'rgba(247, 203, 134, 0.35)';
    ctx.lineWidth = 2;
    for (let r = 1; r <= 4; r++) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.46, w * (0.12 + r * 0.085), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Glowing voyager star / crescent
    const starG = ctx.createRadialGradient(w * 0.5, h * 0.46, 2, w * 0.5, h * 0.46, w * 0.18);
    starG.addColorStop(0, '#fff7e2');
    starG.addColorStop(0.35, '#f6c373');
    starG.addColorStop(1, 'rgba(246, 195, 115, 0)');
    ctx.fillStyle = starG;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.46, w * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Subtle starry dust
    ctx.fillStyle = '#fff3d6';
    for (let s = 0; s < 55; s++) {
      ctx.globalAlpha = 0.25 + rand() * 0.7;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 1 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#f8e6c6';
    ctx.font = `600 ${Math.round(w * 0.068)}px "Noto Serif SC", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('夜航星 · 2026', w / 2, h * 0.84);
    ctx.fillStyle = 'rgba(248, 230, 198, 0.58)';
    ctx.font = `${Math.round(w * 0.032)}px "JetBrains Mono", monospace`;
    ctx.fillText('NIGHT VOYAGER // MEMORY SIDE A', w / 2, h * 0.91);
  }

  // Subtle film warm vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(255, 240, 215, 0.04)');
  vig.addColorStop(1, 'rgba(10, 7, 6, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Subtle date stamp on corner (for non-album/work photographic shots)
  if (theme !== 'workStudio' && theme !== 'albumArt') {
    ctx.fillStyle = 'rgba(255, 224, 174, 0.78)';
    ctx.font = `600 ${Math.max(12, Math.round(h * 0.038))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(date, w - 16, h - 14);
  }

  // Subtle private tag indicator on private placeholders so the user can clearly see privacy filtering working!
  if (isPrivate) {
    ctx.fillStyle = 'rgba(24, 16, 14, 0.62)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 96, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#f7c38a';
    ctx.font = '600 12px "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('仅朋友圈可见', 24, 31);
  }
}

function generatePlaceholderCategory(category: PhotoCategory): LoadedPhoto[] {
  const count = TARGET_PLACEHOLDER_COUNTS[category];
  const maxEdge = MAX_EDGE_BY_CATEGORY[category];
  const items: LoadedPhoto[] = [];

  const wallThemes: PlaceholderTheme[] = [
    'sunsetMountain', 'oceanHorizon', 'springBlossom', 'cityTwilight', 'cafeOverhead',
    'rainyWindow', 'autumnGinkgo', 'snowyPine', 'foodTable',
  ];
  const dailyThemes: PlaceholderTheme[] = ['cafeOverhead', 'foodTable', 'rainyWindow', 'springBlossom', 'autumnGinkgo'];
  const travelThemes: PlaceholderTheme[] = ['sunsetMountain', 'oceanHorizon', 'cityTwilight', 'snowyPine', 'autumnGinkgo'];

  const aspectChoices: Array<[number, number]> =
    category === 'album'
      ? [[1, 1]]
      : category === 'work'
        ? [[16, 10], [4, 3]]
        : category === 'travel'
          ? [[3, 2], [4, 3], [4, 5]]
          : [[4, 3], [3, 4], [1, 1], [3, 2], [4, 5]];

  const captions =
    category === 'wall'
      ? WALL_CAPTIONS
      : category === 'daily'
        ? DAILY_CAPTIONS
        : category === 'travel'
          ? TRAVEL_CAPTIONS
          : category === 'work'
            ? WORK_CAPTIONS
            : ['夜航星'];

  for (let i = 0; i < count; i++) {
    const [aw, ah] = aspectChoices[i % aspectChoices.length];
    const aspect = aw / ah;
    // Keep placeholder pixel resolution balanced for crisp look + ultra-fast startup
    const cap = category === 'wall' ? Math.min(maxEdge, 384) : Math.min(maxEdge, 640);
    const w = aspect >= 1 ? cap : Math.round(cap * aspect);
    const h = aspect >= 1 ? Math.round(cap / aspect) : cap;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    const month = Math.min(12, Math.floor((i / Math.max(1, count)) * 12) + 1);
    const day = ((i * 7 + 5) % 27) + 1;
    const date = `2026.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`;
    const caption = captions[i % captions.length];

    const isPrivate =
      (category === 'wall' && (i === 12 || i === 18 || i === 26)) ||
      (category === 'daily' && (i === 10 || i === 16)) ||
      (category === 'travel' && i === 7) ||
      (category === 'work' && i === 6);

    const theme: PlaceholderTheme =
      category === 'album'
        ? 'albumArt'
        : category === 'work'
          ? 'workStudio'
          : category === 'daily'
            ? dailyThemes[i % dailyThemes.length]
            : category === 'travel'
              ? travelThemes[i % travelThemes.length]
              : wallThemes[i % wallThemes.length];

    const palette = CURATED_PALETTES[(i + category.length * 3) % CURATED_PALETTES.length];
    drawPlaceholderScene(ctx, w, h, theme, palette, (i + 1) * 997 + category.charCodeAt(0) * 31, caption, date, isPrivate);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;

    items.push({
      id: `placeholder-${category}-${i}`,
      category,
      filename: `${isPrivate ? '_private_' : ''}demo_${category}_${i + 1}.png`,
      texture,
      canvas,
      aspect,
      date,
      caption,
      publicSafe: !isPrivate,
      isPlaceholder: true,
    });
  }

  return items;
}

/** Decode & downscale a real user photo via offscreen Canvas (VRAM protection) */
async function loadAndResizeRealPhoto(entry: DiscoveredPhoto, index: number): Promise<LoadedPhoto | null> {
  const maxEdge = MAX_EDGE_BY_CATEGORY[entry.category];
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = entry.url;
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) return null;

    const aspect = natW / natH;
    const scale = Math.min(1, maxEdge / Math.max(natW, natH));
    const targetW = Math.max(2, Math.round(natW * scale));
    const targetH = Math.max(2, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;

    const override = DESK_2026.photoOverrides[entry.filename];
    const cleanName = entry.filename.replace(/\.[^.]+$/, '').replace(/^_private[_-]?/i, '');
    const dateMatch = cleanName.match(/(202\d[-._]?\d{2}[-._]?\d{2})/);
    const derivedDate = dateMatch
      ? dateMatch[1].replace(/[-_]/g, '.').replace(/^(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3')
      : `2026.${String(((index % 12) + 1)).padStart(2, '0')}`;

    return {
      id: `real-${entry.category}-${entry.filename}`,
      category: entry.category,
      filename: entry.filename,
      texture,
      canvas,
      aspect,
      date: override?.date ?? derivedDate,
      caption: override?.caption ?? cleanName.slice(0, 16),
      publicSafe: override?.publicSafe ?? entry.publicSafe,
      isPlaceholder: false,
    };
  } catch {
    return null;
  }
}

async function fetchLiveManifest() {
  if (import.meta.env.DEV) {
    try {
      const res = await fetch('/@photo-manifest.json', { cache: 'no-store' });
      if (res.ok) {
        return (await res.json()) as typeof photoManifest;
      }
    } catch {
      // Fallback to virtual module manifest
    }
  }
  return photoManifest;
}

/** Load all categories (real files when present, otherwise cohesive procedural placeholders) */
export async function loadPhotoCollection(): Promise<PhotoCollection> {
  const manifest = await fetchLiveManifest();
  const categories: PhotoCategory[] = ['wall', 'daily', 'travel', 'work', 'album'];

  const result: Record<PhotoCategory, LoadedPhoto[]> = {
    wall: [],
    daily: [],
    travel: [],
    work: [],
    album: [],
  };
  let totalRealCount = 0;

  for (const category of categories) {
    const discovered = manifest.photos[category] ?? [];
    if (discovered.length > 0) {
      // Process in small batches so main thread stays responsive even with 100 photos
      const loaded: LoadedPhoto[] = [];
      const batchSize = 8;
      for (let i = 0; i < discovered.length; i += batchSize) {
        const slice = discovered.slice(i, i + batchSize);
        const batchRes = await Promise.all(
          slice.map((entry, offset) => loadAndResizeRealPhoto(entry, i + offset)),
        );
        for (const item of batchRes) {
          if (item) loaded.push(item);
        }
      }
      if (loaded.length > 0) {
        result[category] = loaded;
        totalRealCount += loaded.length;
        continue;
      }
    }
    result[category] = generatePlaceholderCategory(category);
  }

  const dispose = () => {
    for (const category of categories) {
      for (const item of result[category]) {
        item.texture.dispose();
      }
    }
  };

  return {
    ...result,
    hasBgm: manifest.hasBgm,
    totalRealCount,
    dispose,
  };
}

/**
 * Filter & seamlessly backfill a photo list to target slot count so enabling "抖音公开版"
 * never leaves empty holes on the corkboard, album, travel postcards, or monitor.
 */
export function resolveVisiblePhotos(
  photos: LoadedPhoto[],
  publicSafeMode: boolean,
  minSlots?: number,
): LoadedPhoto[] {
  if (photos.length === 0) return [];
  const pool = publicSafeMode ? photos.filter((p) => p.publicSafe) : photos;
  const effectivePool = pool.length > 0 ? pool : photos;
  const targetLen = minSlots ?? photos.length;

  if (!publicSafeMode && effectivePool.length >= targetLen) {
    return effectivePool.slice(0, targetLen);
  }

  // Preserve original positions for safe photos and seamlessly backfill hidden slots
  const output: LoadedPhoto[] = [];
  let safeCursor = 0;
  for (let i = 0; i < targetLen; i++) {
    const candidate = photos[i % photos.length];
    if (!publicSafeMode || candidate.publicSafe) {
      output.push(candidate);
    } else {
      // Seamlessly backfill from safe pool (shifted so adjacent duplicates are avoided)
      const replacement = effectivePool[(safeCursor * 3 + 1) % effectivePool.length];
      safeCursor++;
      output.push(replacement);
    }
  }
  return output;
}
