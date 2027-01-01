import { Mat4, math, Vec3 } from 'playcanvas';

import type { ClosetPart } from '@/entities/character/lib/playcanvas/closet-model';
import type { Look } from '@/entities/character/model/closet';

/** 허리띠를 노출하는 상의에는 데님의 좁은 허리를 넓히고, 덮어 입는 상의에는 버클과 단추까지 안으로 넣습니다. */
const waistAdjustment = (top: Look['top'], bottom: Look['bottom']) => {
  const denim = bottom === '00';
  if (top === bottom) return { depth: 0, lift: 0 };
  if (['A3', 'B2', 'B4', 'C2'].includes(top)) {
    // 세일러 셔츠의 하단은 다른 셔츠보다 높고, 데님 허리선은 일반 팬츠보다 높습니다.
    const lift = (top === 'B2' ? 0.006 : 0) - (denim ? 0.01 : 0);
    return { depth: denim ? 0.13 : 0, lift };
  }
  if (denim) return { depth: 0, lift: 0 };
  const bulky = ['A3', 'B2', 'B3'].includes(bottom);
  return { depth: top === '00' ? -0.18 : bulky ? -0.16 : -0.08, lift: 0 };
};

/**
 * 같은 뼈대를 쓰더라도 GLB마다 정점의 양자화 범위가 다릅니다. 대기 자세의 골반을 기준으로
 * 공통 좌표계에서 허리만 재단하고, 조합을 바꿀 때마다 원래 좌표에서 시작해 오차 누적을 막습니다.
 */
export const createWaistFit = (mesh: ClosetPart) => {
  const { bones, inverseBind } = mesh.skin;
  const hip = bones.findIndex(bone => bone.name === 'Hips');
  if (hip < 0) throw new Error('골반 뼈가 없습니다.');
  const toBody = new Mat4().mul2(bones[hip].getWorldTransform(), inverseBind[hip]);
  const toMesh = toBody.clone().invert();
  const original = mesh.positions;
  const point = new Vec3();
  let lastDepth = 0;
  let lastLift = 0;

  return (top: Look['top'], bottom: Look['bottom']) => {
    const { depth, lift } = waistAdjustment(top, bottom);
    if (depth === lastDepth && lift === lastLift) return;
    const position = original.slice();
    for (let i = 0; i < position.length; i += 3) {
      point.set(original[i], original[i + 1], original[i + 2]);
      toBody.transformPoint(point, point);
      if (point.y <= 0.435) continue;
      // 골반 아래 주름과 옆선은 유지하고 허리 중심을 기준으로 앞뒤 여유를 더 많이 조절합니다.
      const ease = depth * math.smoothstep(0.435, 0.498, point.y);
      point.x *= 1 + ease * 0.56;
      point.z += (point.z - 0.012) * ease;
      point.y += lift * math.smoothstep(0.5, lift < 0 ? 0.55 : 0.53, point.y);
      toMesh.transformPoint(point, point);
      position[i] = point.x;
      position[i + 1] = point.y;
      position[i + 2] = point.z;
    }
    mesh.positions = position;
    lastDepth = depth;
    lastLift = lift;
  };
};
