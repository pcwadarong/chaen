import { buildReadingHref, findReadingHref, SITE_MENU } from '@/entities/scene/model/site-menu';
import { toPlace, VILLAGE_PLACES, type VillagePlaceId } from '@/widgets/village/model/village-map';
import type { Spot } from '@/widgets/village/model/village-river';

/** 문에서 이만큼 가까우면 들어갈 수 있고, `leave`보다 멀어져야 안내를 걷습니다(m). 경계에서 깜빡이지 않습니다. */
const REACH = { enter: 2.2, leave: 2.8 } as const;

/** 건물마다 문 앞에서 들어가는 곳입니다. 아틀리에는 잠겨 있습니다. */
export const PLACE_ENTRIES = {
  board: { href: '/guest', id: 'guest' },
  gallery: { href: '/gallery', id: 'gallery' },
  lab: { href: '/project?lab=1', id: 'lab' },
  office: { href: '/resume?office=1', id: 'office' },
  studio: null,
} as const satisfies Record<VillagePlaceId, { href: string; id: string } | null>;

/** 걷지 않고 갈 때 건물마다 열리는 페이지입니다. 연구실에서 3D로 보던 것은 두 목록으로 나뉩니다. */
export const PLACE_PAGES = {
  board: [{ href: '/guest', id: 'guest' }],
  gallery: [{ href: '/gallery?reading=1', id: 'gallery' }],
  lab: [
    { href: '/project', id: 'project' },
    { href: '/articles', id: 'articles' },
  ],
  office: [{ href: '/resume', id: 'resume' }],
  studio: [],
} as const satisfies Record<VillagePlaceId, readonly { href: string; id: string }[]>;

/**
 * 마을에서 글 화면으로 바꿀 때 열 주소입니다. 메뉴로 고른 페이지를 열되, 걸어서 다른 건물까지 갔으면
 * 그 앞에 서 있는 동안 그 건물의 페이지를 엽니다.
 *
 * @param from 메뉴나 글 화면에서 고르고 온 페이지입니다. 없으면 홈입니다.
 * @param near 지금 앞에 서 있는 건물입니다.
 * @param last 메뉴를 고른 뒤 마지막으로 앞에 섰던 건물입니다.
 */
export const findVillageReadingHref = (
  from: string | null,
  near: VillagePlaceId | null,
  last: VillagePlaceId | null,
) => {
  const pick = SITE_MENU.find(({ id }) => id === from);
  if (!last || pick?.stop === last) return findReadingHref(from, '/');

  return (near && PLACE_PAGES[near][0]?.href) ?? buildReadingHref('/');
};

/**
 * 지금 문 앞에 서 있는 건물을 찾습니다.
 *
 * @param spot 서 있는 자리입니다.
 * @param current 방금까지 문 앞에 있던 건물입니다.
 * @returns 문 앞의 건물입니다. 없으면 null입니다.
 */
export const findEntrance = (spot: Spot, current: VillagePlaceId | null): VillagePlaceId | null => {
  const near = VILLAGE_PLACES.find(place => {
    const { x, z } = toPlace(place, spot);
    const aside = Math.max(0, Math.abs(x - place.door.x) - place.door.halfWidth);
    const ahead = z - place.size.halfZ;

    // 벽 뒤에서는 가까워도 문이 보이지 않습니다.
    return (
      ahead > 0 && Math.hypot(aside, ahead) < (place.id === current ? REACH.leave : REACH.enter)
    );
  });

  return near?.id ?? null;
};
