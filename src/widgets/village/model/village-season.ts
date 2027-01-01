const SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type VillageSeason = (typeof SEASONS)[number];

/** 마을에 들어온 기기의 월(1~12)을 기준으로 3·6·9·12월에 계절을 바꿉니다. 미리보기에서는 주소로 고를 수 있습니다. */
export const resolveVillageSeason = (month: number, override?: string | null): VillageSeason =>
  SEASONS.find(season => season === override) ?? SEASONS[Math.floor(month / 3) % 4];
