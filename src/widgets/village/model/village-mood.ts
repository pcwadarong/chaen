import type { DayTime } from '@/entities/scene/model/day-time';
import type { VillageSeason } from '@/widgets/village/model/village-season';

/** 때마다의 하늘과 빛입니다. 색은 화면에 보이는 그대로의 sRGB입니다. */
export type VillageMood = {
  /** 그늘진 곳에도 고르게 닿는 빛입니다. */
  ambient: string;
  /** 창과 문틈에서 새어 나오는 빛입니다. */
  glow: string;
  /** 가로등이 둘레를 비추는 세기입니다. 0이면 꺼져 있습니다. */
  lamp: number;
  /** 위에서 아래로 이어지는 하늘입니다. 마지막 색은 지평선입니다. */
  sky: readonly [top: string, middle: string, horizon: string];
  sun: {
    color: string;
    /** 해의 높이와, 남쪽에서 동쪽으로 돈 각도입니다. 도(°)입니다. */
    elevation: number;
    heading: number;
    intensity: number;
  };
};

export const VILLAGE_MOODS: Record<DayTime, VillageMood> = {
  dawn: {
    ambient: '#8587ac',
    glow: '#ffdf9a',
    lamp: 0.35,
    sky: ['#5d6ea8', '#c9a3b8', '#f6cfae'],
    sun: { color: '#ffd3ae', elevation: 24, heading: 62, intensity: 0.95 },
  },
  evening: {
    ambient: '#4b5488',
    glow: '#ffd98c',
    lamp: 0.9,
    sky: ['#151a38', '#2a3160', '#565488'],
    sun: { color: '#a9b8ee', elevation: 48, heading: 34, intensity: 0.75 },
  },
  morning: {
    ambient: '#939daf',
    glow: '#b9d6e2',
    lamp: 0,
    sky: ['#459ad9', '#9fd3f3', '#f6f3df'],
    sun: { color: '#ffedc8', elevation: 48, heading: 38, intensity: 1.12 },
  },
  sunset: {
    ambient: '#85779f',
    glow: '#ffdf9a',
    lamp: 0.4,
    sky: ['#454a8a', '#a878a8', '#efb097'],
    sun: { color: '#ffc096', elevation: 26, heading: -58, intensity: 1.0 },
  },
};

/** 아침부터 오후 네 시까지의 하늘과 빛입니다. 노을부터 새벽까지는 그때의 고유한 빛을 유지합니다. */
const DAYLIGHT = {
  spring: {
    fog: '#ffe0ea',
    ambient: '#a0a2b7',
    sun: '#fff0db',
    intensity: 1.08,
    sky: ['#5faadd', '#b3dcf3', '#ffe6d9'],
  },
  summer: {
    fog: '#cceeff',
    ambient: '#879fc0',
    sun: '#fff6e0',
    intensity: 1.1,
    sky: ['#228cd8', '#78d2fa', '#def7f4'],
  },
  autumn: {
    fog: '#c5d5e4',
    ambient: '#a39aac',
    sun: '#eaf4ff',
    intensity: 1.07,
    sky: ['#5586c1', '#a6d4f5', '#ffe1c0'],
  },
  winter: {
    fog: '#fffcf6',
    ambient: '#b7bdd0',
    sun: '#fff5ea',
    intensity: 0.9,
    sky: ['#87abd5', '#c7e0f5', '#fff2f0'],
  },
} as const;

/** 가까운 광장은 선명하게 두고 겨울에는 같은 거리에서 안개가 더 짙어지도록 합니다. */
export const villageMood = (time: DayTime, season: VillageSeason) => {
  const mood = VILLAGE_MOODS[time];
  const daylight = DAYLIGHT[season];
  const fog = {
    start: 20,
    end: season === 'winter' ? 82 : 101,
    color: time === 'morning' ? daylight.fog : mood.sky[2],
  };
  if (time !== 'morning') return { ...mood, fog };
  const { ambient, sky, sun, intensity } = daylight;
  return { ...mood, fog, ambient, sky, sun: { ...mood.sun, color: sun, intensity } };
};
