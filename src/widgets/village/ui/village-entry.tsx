import React, { useState } from 'react';

import type { DayTime } from '@/entities/scene/model/day-time';
import { SceneEntry } from '@/entities/scene/ui/scene-entry';
import { useIsHydrated } from '@/shared/lib/react/use-is-hydrated';
import board from '@/widgets/village/assets/board.webp';
import gallery from '@/widgets/village/assets/gallery.webp';
import lab from '@/widgets/village/assets/lab.webp';
import office from '@/widgets/village/assets/office.webp';
import plaza from '@/widgets/village/assets/plaza.webp';
import street from '@/widgets/village/assets/street.webp';
import { isVillageStop, lastVisit } from '@/widgets/village/model/village-arrival';
import type { VillageSeason } from '@/widgets/village/model/village-season';

const PREVIEWS = { board, gallery, lab, office, plaza };

type Props = {
  at: string | null;
  ready: boolean;
  season: VillageSeason;
  time: DayTime;
};

/**
 * 서버에서는 도착할 곳의 작은 사진을, 기기 시각을 알게 되면 그곳의 낮이나 밤 사진을 보입니다.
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
      village={{
        preview: door ? PREVIEWS[door] : street,
        photo: hydrated ? `/textures/entry-village-${view}.v1.webp` : null,
      }}
    />
  );
};
