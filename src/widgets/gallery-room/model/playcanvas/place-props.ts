import { type AppBase, Entity } from 'playcanvas';

import type { RoomProp } from '@/widgets/gallery-room/model/room-spec';

/** 세 전시실이 돌려 쓰는 소품입니다. 한 번 받으면 다른 방에서는 받아 둔 것을 씁니다. */
export const SHARED_PROPS_MODEL = '/models/gallery_props.v3.glb';

/**
 * 돌려 쓰는 소품을 방의 모델에 놓습니다. 모양은 나눠 쓰고 자리만 따로 가집니다.
 * 이름이 `<종류>_`로 시작하는 메시를 모두 놓으므로, 재질은 방의 다른 메시처럼 이름이 정합니다.
 *
 * @param app 소품을 놓을 앱입니다.
 * @param source 소품을 넣을 방의 모델입니다.
 * @param shared 소품 파일에서 꺼낸 모델입니다. 장면에는 넣지 않습니다.
 * @param props 놓을 소품과 자리입니다.
 * @throws 소품 파일에 없는 종류면 오류를 냅니다.
 */
export const placeProps = (
  app: AppBase,
  source: Entity,
  shared: Entity,
  props: readonly RoomProp[],
) =>
  props.forEach(({ kind, position, rotationY = 0, scale = 1 }) => {
    const parts = shared.find(({ name }) => name.startsWith(`${kind}_`)) as Entity[];
    if (!parts.length) throw new Error(`소품 파일에 ${kind}이(가) 없습니다.`);

    const [x, y, z] = typeof scale === 'number' ? [scale, scale, scale] : scale;
    parts.forEach(part => {
      // 모델은 압축하면서 메시마다 제 배율과 자리를 가집니다. 그 위에 방의 자리를 덧씌웁니다.
      const place = new Entity(kind, app);
      place.addChild(part.clone());
      place.setLocalPosition(...position);
      place.setLocalEulerAngles(0, (rotationY * 180) / Math.PI, 0);
      place.setLocalScale(x, y, z);
      source.addChild(place);
    });
  });
