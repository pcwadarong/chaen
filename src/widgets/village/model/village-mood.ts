import type { DayTime } from '@/entities/scene/model/day-time';

/** 때마다의 하늘과 빛입니다. 색은 화면에 보이는 그대로의 sRGB입니다. */
export type VillageMood = {
  /** 그늘진 곳에도 고르게 닿는 빛입니다. */
  ambient: string;
  /** 창과 문틈에서 새어 나오는 빛입니다. */
  glow: string;
  /** 가로등이 둘레를 비추는 세기입니다. 0이면 꺼져 있습니다. */
  lamp: number;
  /** 위에서 아래로 이어지는 하늘입니다. 마지막 색으로 먼 언덕이 흐려집니다. */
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
    ambient: '#9aa3b4',
    glow: '#b9d6e2',
    lamp: 0,
    sky: ['#4f9fd8', '#a9d7ec', '#e8f3ea'],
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
