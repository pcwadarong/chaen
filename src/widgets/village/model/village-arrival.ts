import type { VillageStop } from '@/entities/scene/model/site-menu';
import type { Walker } from '@/entities/walker/model/walk';
import { fromPlace, VILLAGE_PLACES, VILLAGE_PLAZA } from '@/widgets/village/model/village-map';

/** 메뉴로 자리를 옮긴 한 번입니다. 같은 곳을 다시 골라도 옮기도록, 누를 때마다 새로 만듭니다. */
export type VillageArrival = { stop: VillageStop };

/** 문에서 떨어져 서는 거리(m)입니다. 걷지 않아도 들어가는 버튼이 보이는 범위 안입니다. */
const DOOR_DISTANCE = 1.9;

const STOPS: readonly string[] = [
  'board',
  'gallery',
  'lab',
  'office',
  'plaza',
] satisfies VillageStop[];

/** 주소에 적힌 자리가 마을에 있는 곳인지 봅니다. */
export const isVillageStop = (value: string): value is VillageStop => STOPS.includes(value);

/**
 * 메뉴로 왔을 때 서는 자리입니다. 문 앞에 서서 건물이 향한 방향의 반대쪽을 봅니다.
 *
 * @param stop 고른 자리입니다.
 */
export const findArrivalSpot = (stop: VillageStop): Pick<Walker, 'heading' | 'x' | 'z'> => {
  const place = VILLAGE_PLACES.find(({ id }) => id === stop);
  if (!place) return { x: VILLAGE_PLAZA.x, z: VILLAGE_PLAZA.z, heading: Math.PI };

  return {
    heading: Math.PI + (place.turn * Math.PI) / 180,
    ...fromPlace(place, { x: place.door.x, z: place.size.halfZ + DOOR_DISTANCE }),
  };
};
