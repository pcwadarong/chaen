import { type AppBase, type Entity, Quat } from 'playcanvas';

import { loadModel } from '@/shared/lib/playcanvas/load-model';
import { VILLAGE_PLACES, type VillagePlaceId } from '@/widgets/village/model/village-map';

/** 파일마다 노드 이름과 마을의 건물 ID가 같습니다. */
const EXTERIORS: readonly { ids: VillagePlaceId[]; path: string }[] = [
  { ids: ['gallery', 'board'], path: '/models/village_gallery.v9.glb' },
  { ids: ['lab', 'studio', 'office'], path: '/models/village_workshops.v5.glb' },
];

/**
 * 외관 파일을 동시에 받아 각 건물의 바닥으로 옮깁니다.
 * 파일을 못 받거나 노드가 빠졌으면 그 파일의 건물만 기본 도형으로 그립니다.
 *
 * @param app 모델을 그릴 마을 앱입니다.
 * @param signal 마을에서 떠나면 받기를 멈추는 신호입니다.
 * @returns 장면에 붙일 모델과 기본 도형을 생략할 건물 ID입니다.
 */
export const loadVillageExterior = async (app: AppBase, signal: AbortSignal) => {
  const loaded = await Promise.all(
    EXTERIORS.map(({ path }) => loadModel(app, path, signal).catch(() => null)),
  );
  signal.throwIfAborted();

  const models: Entity[] = [];
  const placed = new Set<VillagePlaceId>();
  loaded.forEach((model, index) => {
    if (!model) return;
    const { ids } = EXTERIORS[index];
    for (const { id, x, floor, z, turn, scale = 1 } of VILLAGE_PLACES) {
      if (!ids.includes(id)) continue;
      const node = model.findByName(id);
      if (!node) {
        model.destroy();
        return;
      }
      // Meshopt가 넣은 중심 오프셋도 바닥 원점 기준으로 함께 돌리고 줄입니다.
      const rotation = new Quat().setFromEulerAngles(0, turn, 0);
      node.setLocalPosition(rotation.transformVector(node.getLocalPosition()).mulScalar(scale));
      node.setLocalRotation(rotation.mul(node.getLocalRotation()));
      if (scale !== 1) node.setLocalScale(node.getLocalScale().clone().mulScalar(scale));
      node.translate(x, floor, z);
    }
    models.push(model);
    ids.forEach(id => placed.add(id));
  });
  return { models, placed };
};

export type VillageExterior = Awaited<ReturnType<typeof loadVillageExterior>>;
