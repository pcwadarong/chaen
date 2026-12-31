import * as THREE from 'three';

import type { Look } from '@/entities/character/model/closet';

/**
 * FigureBase에는 각 착장에서 드러나는 피부만 남아 있습니다.
 * 대기 자세에서 발목의 공통 정점 고리가 높이 0.139와 0.163에 있어 그 사이에서 나눕니다.
 * 낮은 양말이나 샌들의 발은 긴 바짓단까지 닿도록 위 고리까지 이어 줍니다.
 */
export const createLegFit = (scene: THREE.Group) => {
  const skin = scene.getObjectByName('FigureBase');
  if (!(skin instanceof THREE.SkinnedMesh)) throw new Error('Missing FigureBase');
  const { geometry, skeleton } = skin;
  const index = geometry.getIndex()!;
  const joints = geometry.getAttribute('skinIndex');
  const leg = skeleton.bones.map(bone => /^(Thigh|Knee|Shin|Foot|Toe)/.test(bone.name));
  scene.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  const heights = new Float32Array(joints.count);
  for (let i = 0; i < joints.count; i++) {
    if (leg[joints.getX(i)])
      heights[i] = skin.getVertexPosition(i, point).applyMatrix4(skin.matrixWorld).y;
  }
  const torso: number[] = [],
    calf: number[] = [],
    cuff: number[] = [],
    foot: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    const y = Math.min(heights[a], heights[b], heights[c]);
    const section = y === 0 ? torso : y < 0.13 ? foot : y < 0.15 ? cuff : calf;
    section.push(a, b, c);
  }

  // 상의와 신발만 같은 리그일 때도 피부가 한 번에 그려지도록 선택한 영역의 인덱스를 앞쪽에 모읍니다.
  const sections = [torso, calf, cuff, foot].map(indices => new Uint32Array(indices));
  let previous: boolean[] = [];
  return (
    upper: boolean,
    lower: boolean,
    shoe: boolean,
    bottom: Look['top'] | Look['bottom'],
    footwear: Look['shoe'],
  ) => {
    const lowShoe = ['A3', 'B1', 'B3', 'B4'].includes(footwear);
    const ankle = bottom === footwear ? lower : shoe;
    const selected = [upper, lower, lowShoe ? ankle : lower, lowShoe && ankle];
    if (selected.every((value, i) => value === previous[i])) return;
    previous = selected;
    let count = 0;
    for (const [i, section] of sections.entries()) {
      if (selected[i]) {
        index.array.set(section, count);
        count += section.length;
      }
    }
    index.needsUpdate = true;
    geometry.setDrawRange(0, count);
    skin.visible = count > 0;
  };
};
