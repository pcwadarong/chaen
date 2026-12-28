import { ball } from '@/entities/walker/model/playcanvas/shape-batch';
import { scatter } from '@/widgets/village/model/village-rocks';

/** 꽃술 아래는 그늘지고 바깥으로 갈수록 넓게 열리는 꽃잎 다섯 장입니다. 뒷면에서도 보이도록 양면을 그립니다. */
const createWildflower = () => {
  const positions = [0, 0, 0];
  const normals = [0, 1, 0];
  const shades = [0.72];
  const indices: number[] = [];
  const profile = [0.36, 0.78, 0.96, 1, 0.96, 0.78];
  const count = profile.length * 5;
  for (let i = 0; i < count; i++) {
    const angle = (i * Math.PI * 2) / count;
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    const petal = Math.floor(i / profile.length);
    const radius = profile[i % profile.length] * (0.94 + 0.11 * scatter(petal, 13));
    const rise = 0.23 + scatter(petal, 7) * 0.16;
    positions.push(x * radius, radius * radius * rise, z * radius);
    normals.push(-x * rise, 1, -z * rise);
    shades.push(0.86 + radius * 0.2);
    const next = ((i + 1) % count) + 1;
    indices.push(0, i + 1, next, 0, next, i + 1);
  }
  return { positions, normals, indices, shades };
};

/** 꽃잎이 가리는 밑면을 생략하고 두 겹의 테두리로 낮고 둥근 꽃술을 만듭니다. */
const createPollen = () => {
  const positions = [0, 1, 0];
  const normals = [0, 1, 0];
  const shades = [1.07];
  const indices: number[] = [];
  const count = 8;
  for (let i = 0; i < count; i++) {
    const angle = (i * 2 * Math.PI) / count;
    const x = Math.sin(angle),
      z = Math.cos(angle);
    positions.push(0.77 * x, 0.69, 0.77 * z, x, 0, z);
    normals.push(0.78 * x, 0.62, 0.78 * z, x, 0.12, z);
    shades.push(1, 0.82);
    const a = 1 + 2 * i;
    const b = 1 + 2 * ((i + 1) % count);
    indices.push(0, a, b, a, a + 1, b, b, a + 1, b + 1);
  }
  return { positions, normals, shades, indices };
};

/** 그늘진 속잎 둘레에 세 겹으로 잎을 둘러 아래는 옆으로 퍼지고 가운데는 위로 자라게 합니다. */
const createShrub = () => {
  const { positions, normals, indices } = ball(0.61, 4);
  const shades = Array<number>(positions.length / 3).fill(0.69);
  // 뿌리에서 잰 거리, 양옆으로 퍼지는 폭, 잎맥에서 가장자리까지 처지는 높이입니다.
  const outline = [
    [0, 0, 0],
    [0.42, -0.29, 0.1],
    [0.82, -0.24, 0.08],
    [1, 0, 0],
    [0.82, 0.24, 0.08],
    [0.42, 0.29, 0.1],
  ];
  for (const [layer, count] of [12, 9, 6].entries()) {
    for (let i = 0; i < count; i++) {
      const seed = layer * 17 + i;
      const angle = ((i + scatter(seed, 5) * 0.39) * Math.PI * 2) / count + layer * 1.72;
      const dx = Math.sin(angle),
        dz = Math.cos(angle);
      const length = 0.79 + scatter(seed, 1) * 0.37;
      const reach = [0.84, 0.71, 0.46][layer] * length;
      const lift = [0.26, 0.61, 0.86][layer] * (0.65 + scatter(seed, 2) * 0.58);
      const skew = (scatter(seed, 4) - 0.5) * 0.39;
      const tone = 0.84 + layer * 0.067 + scatter(seed, 3) * 0.18;
      const start = positions.length / 3;
      for (const [t, across, drop] of outline) {
        const r = 0.14 + t * reach;
        const y = -0.17 + lift * t + Math.sin(t * 2.43) * 0.41 - drop;
        const side = across + skew * t;
        positions.push(dx * r + dz * side, y, dz * r - dx * side);
        normals.push(dx * r + dz * across * 1.5, 0.5 + y, dz * r - dx * across * 1.5);
        shades.push(tone * (0.58 + 0.5 * t));
      }
      for (let j = 1; j < outline.length - 1; j++) {
        indices.push(start, start + j, start + j + 1, start, start + j + 1, start + j);
      }
    }
  }
  return { positions, normals, indices, shades };
};

export const POLLEN = createPollen();
export const WILDFLOWER = createWildflower();
export const SHRUB = createShrub();
