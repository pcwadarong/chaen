import { type AppBase, Quat } from 'playcanvas';

import { readPackedModel } from '@/shared/lib/assets/model-transfer';
import { loadModel } from '@/shared/lib/playcanvas/load-model';
import { EXTERIORS } from '@/widgets/village/model/village-exteriors';
import { VILLAGE_PLACES, type VillagePlaceId } from '@/widgets/village/model/village-map';

/** 건물 하나만 받아 마을 바닥에 맞춥니다. 파일이나 노드가 없으면 그 건물의 기본 도형을 유지합니다. */
export const loadVillageExterior = async (
  app: AppBase,
  id: VillagePlaceId,
  signal: AbortSignal,
) => {
  const path = EXTERIORS[id];
  const model = await readPackedModel(path, signal)
    .then(contents => loadModel(app, path, signal, contents))
    .catch(() => null);
  signal.throwIfAborted();

  const node = model?.findByName(id);
  if (!node) {
    model?.destroy();
    return { id, model: null };
  }
  const { x, floor, z, turn, scale = 1 } = VILLAGE_PLACES.find(place => place.id === id)!;
  // Meshopt가 넣은 중심 오프셋도 바닥 원점 기준으로 함께 돌리고 줄입니다.
  const rotation = new Quat().setFromEulerAngles(0, turn, 0);
  node.setLocalPosition(rotation.transformVector(node.getLocalPosition()).mulScalar(scale));
  node.setLocalRotation(rotation.mul(node.getLocalRotation()));
  if (scale !== 1) node.setLocalScale(node.getLocalScale().clone().mulScalar(scale));
  node.translate(x, floor, z);
  return { id, model };
};

export type VillageExterior = Awaited<ReturnType<typeof loadVillageExterior>>;
