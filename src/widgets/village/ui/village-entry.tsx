import React, { useState } from 'react';

import type { DayTime } from '@/entities/scene/model/day-time';
import { SceneEntry } from '@/entities/scene/ui/scene-entry';
import { useIsHydrated } from '@/shared/lib/react/use-is-hydrated';
import { isVillageStop, lastVisit } from '@/widgets/village/model/village-arrival';
import type { VillageSeason } from '@/widgets/village/model/village-season';

type Props = {
  at: string | null;
  ready: boolean;
  season: VillageSeason;
  time: DayTime;
};

/**
 * 기기 시각이 확인되면 도착지의 낮이나 밤 사진 한 장만 요청합니다.
 * 주소에서 목적지를 지운 뒤에도 같은 구도를 유지하고, 실내에서 돌아오면 떠났던 문을 씁니다.
 */
export const VillageEntry = ({ at, ready, season, time }: Props) => {
  const hydrated = useIsHydrated();
  const [door] = useState(() => {
    const place = at ?? lastVisit?.entrance;
    return place && isVillageStop(place) ? place : null;
  });
  const night = time === 'evening';
  const avenue = night ? (season === 'winter' ? 'snow' : 'night') : season;
  const view = door ? `${door}${night ? '-night' : ''}` : avenue;

  return (
    <SceneEntry
      ready={ready}
      village={hydrated ? `/textures/entry-village-${view}.v2.webp` : null}
    />
  );
};
