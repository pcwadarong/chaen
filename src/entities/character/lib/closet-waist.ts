import * as THREE from 'three';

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
export const createWaistFit = (scene: THREE.Group) => {
  const mesh = scene.getObjectByName('bottom_shorts') ?? scene.getObjectByName('bottom_cuffed');
  if (!(mesh instanceof THREE.SkinnedMesh)) throw new Error('하의 메시가 없습니다.');
  const { bones, boneInverses } = mesh.skeleton;
  const hip = bones.findIndex(bone => bone.name === 'Hips');
  if (hip < 0) throw new Error('골반 뼈가 없습니다.');
  scene.updateMatrixWorld(true);
  const toBody = bones[hip].matrixWorld
    .clone()
    .multiply(boneInverses[hip])
    .multiply(mesh.bindMatrix);
  const toMesh = toBody.clone().invert();
  const position = mesh.geometry.getAttribute('position');
  const original = position.clone();
  const point = new THREE.Vector3();
  let lastDepth = 0;
  let lastLift = 0;

  return (top: Look['top'], bottom: Look['bottom']) => {
    const { depth, lift } = waistAdjustment(top, bottom);
    if (depth === lastDepth && lift === lastLift) return;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(original, i).applyMatrix4(toBody);
      if (point.y <= 0.435) continue;
      // 골반 아래 주름과 옆선은 유지하고 허리 중심을 기준으로 앞뒤 여유를 더 많이 조절합니다.
      const ease = depth * THREE.MathUtils.smoothstep(point.y, 0.435, 0.498);
      point.x *= 1 + ease * 0.56;
      point.z += (point.z - 0.012) * ease;
      point.y += lift * THREE.MathUtils.smoothstep(point.y, 0.5, lift < 0 ? 0.55 : 0.53);
      point.applyMatrix4(toMesh);
      position.setXYZ(i, point.x, point.y, point.z);
    }
    position.needsUpdate = true;
    lastDepth = depth;
    lastLift = lift;
  };
};
