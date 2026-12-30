import { type BoundingBox, BoundingSphere, type Camera, type Frustum } from 'playcanvas';

type VillageTarget = {
  bounds: BoundingSphere | readonly BoundingBox[];
  setVisible: (visible: boolean) => void;
};

/** 작은 소품은 동작 범위를 감싼 구로, 물길은 한 구간이라도 시야에 걸치는지로 판단합니다. */
const inView = (frustum: Frustum, bounds: VillageTarget['bounds']) => {
  if (bounds instanceof BoundingSphere) return frustum.containsSphere(bounds) !== 0;
  for (const box of bounds) {
    if (frustum.containsAabb(box)) return true;
  }
  return false;
};

/**
 * 카메라가 움직이거나 화면 크기가 바뀔 때만 시야를 한 번 갱신해 마을의 동작에 공유합니다.
 * 그림자용 카메라도 켤 수 있는 visibleThisFrame 대신 본 화면의 시야를 씁니다.
 */
export const createVillageView = (...targets: (VillageTarget | null)[]) => {
  const active = targets.filter(target => target !== null);
  return (camera: Camera) => {
    camera.updateFrustum();
    for (const target of active) target.setVisible(inView(camera.frustum, target.bounds));
  };
};
