import { HALL_SLOT_IDS, type PlacedHallId } from '@/entities/gallery/model/hall-walls';
import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryPlacement, GalleryState } from '@/entities/gallery/model/schema';

/**
 * 자리가 정해진 관인지 확인합니다.
 */
export const isPlacedHall = (hallId: GalleryHallId): hallId is PlacedHallId =>
  hallId in HALL_SLOT_IDS;

/**
 * 관의 자리마다 걸린 작품을 정합니다. 자리를 정한 적이 없으면 순서대로 겁니다.
 * 지웠거나 다른 관으로 옮긴 작품의 자리는 비웁니다.
 */
export const resolvePlacement = (
  state: Pick<GalleryState, 'placements'>,
  hallId: PlacedHallId,
  workIds: readonly string[],
): GalleryPlacement => {
  const slotIds = HALL_SLOT_IDS[hallId];
  const saved = state.placements[hallId];
  if (!saved) {
    return Object.fromEntries(slotIds.slice(0, workIds.length).map((id, i) => [id, workIds[i]]));
  }

  const known = new Set(workIds);

  return Object.fromEntries(
    slotIds.flatMap(slotId => {
      const workId = saved[slotId];
      // 한 작품이 두 자리에 적혀 있으면 앞자리에만 겁니다.
      return workId && known.delete(workId) ? [[slotId, workId]] : [];
    }),
  );
};

/**
 * 작품에 자리를 붙이고 넘겨 보는 순서로 늘어놓습니다. 벽에 걸지 않은 작품은 뒤에 둡니다.
 */
export const arrangeByPlacement = <T>(
  works: readonly T[],
  hallId: PlacedHallId,
  placement: GalleryPlacement,
  getId: (work: T) => string,
): { slotId: string | null; work: T }[] => {
  const slotById = new Map(
    HALL_SLOT_IDS[hallId].map((slotId, order) => [placement[slotId], { order, slotId }]),
  );

  return works
    .map(work => ({ slot: slotById.get(getId(work)), work }))
    .sort((left, right) => (left.slot?.order ?? Infinity) - (right.slot?.order ?? Infinity) || 0)
    .map(({ slot, work }) => ({ slotId: slot?.slotId ?? null, work }));
};

/**
 * 작품을 자리에 겁니다. 이미 걸린 작품이 있으면, 자리에서 온 작품과는 서로 바꾸고 아니면 내립니다.
 */
export const placeWork = (
  placement: GalleryPlacement,
  workId: string,
  slotId: string,
): GalleryPlacement => {
  const { [slotId]: replaced, ...others } = placement;
  const from = Object.keys(others).find(id => others[id] === workId);
  if (from) delete others[from];

  return {
    ...others,
    ...(from && replaced ? { [from]: replaced } : {}),
    [slotId]: workId,
  };
};

/**
 * 작품을 벽에서 내립니다.
 */
export const unplaceWork = (placement: GalleryPlacement, workId: string): GalleryPlacement =>
  Object.fromEntries(Object.entries(placement).filter(([, id]) => id !== workId));
