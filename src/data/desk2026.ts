export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export interface AnnualStatItem {
  id: string;
  label: string;
  value: string;
  unit?: string;
  detail: string;
  publicSafe: boolean;
  publicFallbackValue?: string;
  publicFallbackDetail?: string;
}

export interface TicketStubData {
  id: string;
  kind: 'flight' | 'rail' | 'cinema' | 'concert';
  title: string;
  subtitle: string;
  routeOrVenue: string;
  date: string;
  seatOrCode: string;
  accentColor: string;
  publicSafe: boolean;
}

export interface GlobeCityPin {
  id: string;
  name: string;
  lat: number;
  lon: number;
  month: string;
  publicSafe: boolean;
}

export interface GashaponQuote {
  id: string;
  kind: 'highlight' | 'regret';
  badge: string;
  text: string;
  subtext: string;
  publicSafe: boolean;
}

export interface PlaylistTrack {
  id: string;
  title: string;
  artist: string;
  lyric: string;
  playCount: string;
  publicSafe: boolean;
}

export interface StationCaption {
  tag: string;
  title: string;
  subtitle: string;
  publicSubtitle?: string;
  align: 'left' | 'right';
}

export interface PhotoOverride {
  publicSafe?: boolean;
  date?: string;
  caption?: string;
}

export interface Desk2026Config {
  profile: {
    name: string;
    publicName: string;
    yearFrom: string;
    yearTo: string;
    filmTitle: string;
    filmSubtitle: string;
    keywords: string[];
    visualTone: string;
  };
  annualSong: {
    title: string;
    artist: string;
    lyric: string;
    publicLyric: string;
    playCountLabel: string;
  };
  playlist: PlaylistTrack[];
  stats: AnnualStatItem[];
  tickets: TicketStubData[];
  globeCities: GlobeCityPin[];
  gashaponQuotes: GashaponQuote[];
  outro: {
    heading: string;
    wishLine: string;
    publicWishLine: string;
    compactSummary: string;
    signaturePrefix: string;
  };
  captions: {
    wall: StationCaption;
    album: StationCaption;
    travel: StationCaption;
    monitor: StationCaption;
    vinyl: StationCaption;
    gashapon: StationCaption;
    calendar: StationCaption;
  };
  /** 按文件名覆写照片脱敏标记或手写标注，例如 "trip_01.jpg": { publicSafe: false, date: "2026.05.01" } */
  photoOverrides: Record<string, PhotoOverride>;
}

export const DESK_2026: Desk2026Config = {
  profile: {
    name: 'Alex',
    publicName: 'Alex',
    yearFrom: '2026',
    yearTo: '2027',
    filmTitle: '2026 → 2027 · 我的记忆书桌',
    filmSubtitle: '↺ 建议横屏观看 · 开启声音',
    keywords: ['重构', '出发', '松弛感'],
    visualTone: '温暖治愈的深夜书桌 + 暖黄台灯主光 + 窗外四季流转',
  },

  annualSong: {
    title: '《夜航星 (Night Voyager)》',
    artist: '不才 / 三体宇宙原声',
    lyric: '「在无数个台灯亮起的深夜，耳机里总有一束光替我校准航向。」',
    publicLyric: '「在无数个台灯亮起的深夜，耳机里总有一束光替我校准航向。」',
    playCountLabel: '全年单曲循环 218 次',
  },

  playlist: [
    {
      id: 'trk-1',
      title: '夜航星',
      artist: '不才',
      lyric: '我是这耀眼的瞬间，是划过天边的刹那火焰',
      playCount: '218次',
      publicSafe: true,
    },
    {
      id: 'trk-2',
      title: '夏夜最后的烟火',
      artist: '颜人中',
      lyric: '晚风吹过窗台的时候，一切焦虑都慢了半拍',
      playCount: '146次',
      publicSafe: true,
    },
    {
      id: 'trk-3',
      title: '给凌晨两点的备忘录',
      artist: '私人歌单收藏',
      lyric: '那晚在虹桥候车厅单曲循环了整整两小时',
      playCount: '93次',
      publicSafe: false,
    },
  ],

  stats: [
    {
      id: 'cities',
      label: '抵达城市',
      value: '11',
      unit: '座',
      detail: '跨越 18,400 km 航程与铁轨',
      publicSafe: true,
    },
    {
      id: 'photos',
      label: '定格瞬间',
      value: '2,846',
      unit: '张',
      detail: '从春日樱花到冬夜初雪',
      publicSafe: true,
    },
    {
      id: 'projects',
      label: '阅读与创造',
      value: '24',
      unit: '项',
      detail: '16 本书 · 8 个认真打磨的作品',
      publicSafe: true,
    },
    {
      id: 'latest-night',
      label: '最晚熄灯日',
      value: '04:18',
      unit: '10.22',
      detail: '通宵把核心版本重构上线',
      publicSafe: false,
      publicFallbackValue: '03:40',
      publicFallbackDetail: '为一个灵光乍现的夜晚亮着台灯',
    },
    {
      id: 'top-word',
      label: '年度高频词',
      value: '松弛感',
      detail: '允许慢一点，但从未停止向前',
      publicSafe: true,
    },
  ],

  tickets: [
    {
      id: 'tkt-flight',
      kind: 'flight',
      title: 'BOARDING PASS',
      subtitle: 'MU5127 · 春日出逃',
      routeOrVenue: 'SHA 上海 → KIX 大阪',
      date: '2026.04.03',
      seatOrCode: 'SEAT 14A · GATE C28',
      accentColor: '#c96f4a',
      publicSafe: true,
    },
    {
      id: 'tkt-rail',
      kind: 'rail',
      title: 'HIGH-SPEED RAIL',
      subtitle: 'G1375 · 追一场日落',
      routeOrVenue: '杭州东 → 大理站',
      date: '2026.07.19',
      seatOrCode: '06车 08F · 靠窗',
      accentColor: '#3f7692',
      publicSafe: true,
    },
    {
      id: 'tkt-cinema',
      kind: 'cinema',
      title: 'CINEMA TICKET',
      subtitle: 'IMAX 午夜重映场',
      routeOrVenue: '星际穿越 · 4号杜比厅',
      date: '2026.09.12',
      seatOrCode: 'ROW 07 · SEAT 11',
      accentColor: '#b98842',
      publicSafe: true,
    },
    {
      id: 'tkt-concert',
      kind: 'concert',
      title: 'LIVE HOUSE PASS',
      subtitle: '秋夜专场 · 全场大合唱',
      routeOrVenue: 'MAO LIVEHOUSE · 晚间场',
      date: '2026.10.26',
      seatOrCode: 'VIP STANDING #089',
      accentColor: '#8d5270',
      publicSafe: true,
    },
    {
      id: 'tkt-private',
      kind: 'rail',
      title: 'PRIVATE TRIP',
      subtitle: '临时决定的回家车票',
      routeOrVenue: '上海虹桥 → 老家南站',
      date: '2026.11.08',
      seatOrCode: '03车 02A · 深夜班次',
      accentColor: '#587860',
      publicSafe: false,
    },
  ],

  globeCities: [
    { id: 'sh', name: '上海', lat: 31.23, lon: 121.47, month: '常驻', publicSafe: true },
    { id: 'osaka', name: '大阪', lat: 34.69, lon: 135.5, month: '04月', publicSafe: true },
    { id: 'dali', name: '大理', lat: 25.6, lon: 100.26, month: '07月', publicSafe: true },
    { id: 'chengdu', name: '成都', lat: 30.57, lon: 104.06, month: '08月', publicSafe: true },
    { id: 'harbin', name: '雪乡', lat: 45.8, lon: 126.53, month: '12月', publicSafe: true },
    { id: 'reykjavik', name: '梦中北境', lat: 64.14, lon: -21.94, month: '2027清单', publicSafe: true },
    { id: 'home', name: '故乡小镇', lat: 29.5, lon: 115.9, month: '11月', publicSafe: false },
  ],

  gashaponQuotes: [
    {
      id: 'hl-1',
      kind: 'highlight',
      badge: '高光时刻',
      text: '把拖延了两年的个人作品真正做完上线，第一次感受到「掌控感」回到了自己手里。',
      subtext: '2026.08 · 桌面台灯下的小小欢呼',
      publicSafe: true,
    },
    {
      id: 'hl-private',
      kind: 'highlight',
      badge: '高光时刻',
      text: '和最好的朋友在洱海边骑车到天黑，把一整年的委屈都吹散在了风里。',
      subtext: '2026.07 · 仅朋友圈可见的深夜感动',
      publicSafe: false,
    },
    {
      id: 'rg-1',
      kind: 'regret',
      badge: '诚实的遗憾',
      text: '下半年熬夜太多、健身卡断更了三个月，也因为犹豫错过了一次本该勇敢出发的邀约。',
      subtext: '2026 踩坑复盘 · 明年把睡眠和坦诚排在第一位',
      publicSafe: true,
    },
    {
      id: 'rg-private',
      kind: 'regret',
      badge: '诚实的遗憾',
      text: '年底忙到连续两周没给家里打视频电话，每次挂断后都有点自责。',
      subtext: '2026.11 · 提醒自己慢一点',
      publicSafe: false,
    },
  ],

  outro: {
    heading: '致认真生活过的 2026，也致即将亮灯的 2027',
    wishLine: '愿新的一年，保有重构的勇气、随时出发的自由，与从容呼吸的松弛感。',
    publicWishLine: '愿 2027，继续奔赴山海、认真创造，把平凡日子过成发光的电影。',
    compactSummary: '11座城 · 2,846张照片 · 24次创造与阅读',
    signaturePrefix: '归档于深夜书桌 · ',
  },

  captions: {
    wall: {
      tag: 'CHAPTER 01 · 春日照片墙',
      title: '那些被图钉留住的微小高光',
      subtitle: '原来回头看时，撑过一整年的，都是这些散落在相纸里的温柔瞬间。',
      align: 'left',
    },
    album: {
      tag: 'CHAPTER 02 · 夏夜实体相册',
      title: '热咖啡、晚风与烟火日常',
      subtitle: '翻过一页页三餐与街角光影，平凡的日子才是最踏实的底色。',
      align: 'right',
    },
    travel: {
      tag: 'CHAPTER 03 · 票根铁盒与地球仪',
      title: '收藏每一次出逃与抵达',
      subtitle: '机票、车票与明信片慢慢叠厚，世界也在脚下一点点亮起坐标。',
      align: 'right',
    },
    monitor: {
      tag: 'CHAPTER 04 · 秋日创造与复盘',
      title: '在屏幕微光里重构自己',
      subtitle: '把模糊的想法敲成现实，每一行记录都是 2026 留下的年轮。',
      align: 'left',
    },
    vinyl: {
      tag: 'CHAPTER 05 · 听觉记忆',
      title: '循环最多的一首年度 BGM',
      subtitle: '唱针落下的时候，整段秋夜都有了专属的配乐与回响。',
      align: 'left',
    },
    gashapon: {
      tag: 'CHAPTER 06 · 扭蛋机里的真心话',
      title: '珍藏高光，也坦然收下遗憾',
      subtitle: '完美不是今年的主题，敢于直面不完美，才算真正长大了一岁。',
      publicSubtitle: '把闪光时刻装进胶囊，也把今年的小遗憾温柔打包翻篇。',
      align: 'left',
    },
    calendar: {
      tag: 'FINALE · 奔赴 2027',
      title: '翻过这一页，烟火刚好落满窗台',
      subtitle: '台灯还亮着，窗外已换新岁——2027，我们继续发光。',
      align: 'right',
    },
  },

  photoOverrides: {},
};

export function getEffectiveStats(publicSafeMode: boolean): AnnualStatItem[] {
  return DESK_2026.stats.map((item) => {
    if (publicSafeMode && !item.publicSafe) {
      return {
        ...item,
        value: item.publicFallbackValue ?? item.value,
        detail: item.publicFallbackDetail ?? item.detail,
      };
    }
    return item;
  });
}

export function getEffectiveTickets(publicSafeMode: boolean): TicketStubData[] {
  return DESK_2026.tickets.filter((t) => !publicSafeMode || t.publicSafe);
}

export function getEffectiveCities(publicSafeMode: boolean): GlobeCityPin[] {
  return DESK_2026.globeCities.filter((c) => !publicSafeMode || c.publicSafe);
}

export function getEffectiveGashaponPair(publicSafeMode: boolean): {
  highlight: GashaponQuote;
  regret: GashaponQuote;
} {
  const highlights = DESK_2026.gashaponQuotes.filter(
    (q) => q.kind === 'highlight' && (!publicSafeMode || q.publicSafe),
  );
  const regrets = DESK_2026.gashaponQuotes.filter(
    (q) => q.kind === 'regret' && (!publicSafeMode || q.publicSafe),
  );

  // In full mode (朋友圈完整版) show personal/private item first if available; in public mode strictly show publicSafe items
  const highlight = publicSafeMode
    ? highlights[0]
    : highlights.find((q) => !q.publicSafe) ?? highlights[0];
  const regret = publicSafeMode
    ? regrets[0]
    : regrets.find((q) => !q.publicSafe) ?? regrets[0];

  return { highlight, regret };
}
