import { ball } from '@/entities/walker/model/playcanvas/shape-batch';
import { scatter } from '@/widgets/village/model/village-rocks';

/** 잎 끝을 살짝 들어 올리고 양옆을 접어, 삼각형 세 개로 오목한 잎 한 장을 만듭니다. */
const LEAF = [
  [0, -1],
  [1, -0.32],
  [0.59, 0.8],
  [-0.59, 0.8],
  [-1, -0.32],
];

/**
 * 속잎을 어둡게 채운 뒤, 바깥에 작은 잎을 황금각 간격으로 포개어 심습니다.
 * 한 장 안에서는 잎 끝과 가장자리가 좁은 곡면을 따르고, 잎마다 깊이와 빛이 다릅니다.
 * 바깥 언덕의 나무에는 큰 잎만 남깁니다. 두 모양을 미리 만들어 모든 나무가 나눠 씁니다.
 */
const createTreeCrown = (isFar: boolean) => {
  // 속잎은 틈으로만 보여 두 거리 모두 48면으로 채웁니다.
  const { positions, normals, indices } = ball(0.846, 4);
  const shades = Array<number>(positions.length / 3).fill(0.84);
  // 잎 수를 줄인 만큼 한 장의 면적을 넓혀 잎 덩이의 윤곽과 겹침을 유지합니다.
  const count = isFar ? 32 : 100;
  const step = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = ((i + 0.5) * 2) / count - 1;
    const r = Math.sqrt(1 - y * y);
    const s = Math.sin(i * step);
    const c = Math.cos(i * step);
    // 이웃한 잎들이 함께 위아래로 물결치되 각각의 잎 끝은 따로 드러납니다.
    const wave = r * Math.sin(i * step * 4 + y * 6);
    const reach = 0.867 + wave * 0.026 + scatter(i, 1) * 0.087;
    const size = (isFar ? 0.425 : 0.229) * (0.77 + scatter(i, 2) * 0.42);
    const skew = (scatter(i, 3) - 0.5) * 2.35;
    const brightness = 0.93 + scatter(i, 4) * 0.31 + (reach - 0.9) * 0.58;
    const start = positions.length / 3;
    for (const [u, v] of LEAF) {
      const across = (u * Math.cos(skew) - v * Math.sin(skew) * 1.16) * size;
      const up = (u * Math.sin(skew) + v * Math.cos(skew) * 1.16) * size;
      const radius = reach - v * 0.042 - Math.abs(u) * 0.02;
      const depth = Math.sqrt(radius * radius - across * across - up * up);
      const dx = c * across - s * y * up;
      const dy = r * up;
      const dz = -s * across - c * y * up;
      positions.push(r * s * depth + dx, y * depth + dy, r * c * depth + dz);
      // 아랫면에 약간의 반사광을 남기고, 잎의 앞뒤가 둥글게 이어지게 합니다.
      normals.push(r * s + dx * 1.45, y * 0.85 + dy * 1.45 + 0.21, r * c + dz * 1.45);
      shades.push(brightness - v * 0.086);
    }
    for (let j = 1; j < LEAF.length - 1; j += 1) indices.push(start, start + j, start + j + 1);
  }
  return { positions, normals, indices, shades };
};

export const CLOSE_CROWN = createTreeCrown(false);
export const DISTANT_CROWN = createTreeCrown(true);
