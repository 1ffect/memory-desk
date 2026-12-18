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

/** AI Agent 通过 postMessage 推送的单条视觉记忆 */
export interface MemoryPhotoItem {
  id: string;
  url: string;
  date?: string;
  caption?: string;
  publicSafe?: boolean;
}

export type MemoryPhotoPayload = Partial<Record<PhotoCategory, MemoryPhotoItem[]>>;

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
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, palette.skyTop);
  bg.addColorStop(0.55, palette.skyMid);
  bg.addColorStop(1, palette.skyBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (theme === 'sunsetMountain') {
    const sx = w * (0.3 + rand() * 0.4);
    const sy = h * 0.44;
    const sunG = ctx.createRadialGradient(sx, sy, 4, sx, sy, w * 0.34);
    sunG.addColorStop(0, palette.light);
    sunG.addColorStop(0.28, palette.accent);
    sunG.addColorStop(1, 'rgba(255,210,160,0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, w, h);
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
      ctx.
