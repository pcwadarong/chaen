import { Vec3 } from 'playcanvas';

import {
  type ClosetPart,
  createSkinReader,
} from '@/entities/character/lib/playcanvas/closet-model';
import type { Look } from '@/entities/character/model/closet';

/**
 * FigureBase에는 각 착장에서 드러나는 피부만 남아 있습니다.
 * 대기 자세에서 발목의 공통 정점 고리가 높이 0.139와 0.163에 있어 그 사이에서 나눕니다.
 * 낮은 양말이나 샌들의 발은 긴 바짓단까지 닿도록 위 고리까지 이어 줍니다.
 */
export const createLegFit = (skin: ClosetPart) => {
  const { indices: index, joints } = skin;
  const leg = skin.skin.bones.map(bone => /^(Thigh|Knee|Shin|Foot|Toe)/.test(bone.name));
  const point = new Vec3();
  const read = createSkinReader(skin);
  const heights = new Float32Array(joints.length / 4);
  for (let i = 0; i < heights.length; i++) {
    if (leg[joints[i * 4]]) heights[i] = read(i, point).y;
  }
  const torso: number[] = [],
    calf: number[] = [],
    cuff: number[] = [],
    foot: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2];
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
        index.set(section, count);
        count += section.length;
      }
    }
    skin.indices = index.subarray(0, count);
    skin.hidden = count === 0;
  };
};
