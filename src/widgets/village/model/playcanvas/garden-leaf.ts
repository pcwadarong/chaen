/**
 * 벤치 옆 화분에 쓸 잎 한 장입니다. 흙에 닿는 원점에서 +Z로 뻗어 자랍니다.
 * 갤러리 화분처럼 가운데 잎맥을 따라 살짝 접고, 가장 넓은 어깨를 지나면 끝이 휘어 내려옵니다.
 * 얇은 한 겹이라 반대편에서 걸어올 때도 보이도록 뒷면을 함께 그립니다.
 */
const createGardenLeaf = () => {
  const positions = [0, 0, 0];
  const normals = [0, 0.4, -0.91];
  const shades = [0.63];
  const front = [0, 1, 2, 0, 2, 3];
  // 뿌리에서 잰 거리, 높이, 잎의 반폭, 잎맥을 따라 기울어지는 각도입니다.
  const sections = [
    [0.14, 0.31, 0.105, 59],
    [0.37, 0.56, 0.234, 31],
    [0.6, 0.619, 0.26, -4],
    [0.81, 0.555, 0.166, -28],
  ];
  sections.forEach(([z, y, width, angle], i) => {
    const slope = (angle * Math.PI) / 180;
    const start = positions.length / 3;
    for (const side of [-1, 0, 1]) {
      positions.push(side * width, y - Math.abs(side) * width * 0.28, z);
      normals.push(side * 0.46, Math.cos(slope), -Math.sin(slope));
      shades.push(0.81 + 0.24 * z + (side === 0 ? 0.09 : 0));
    }
    if (i === 0) return;
    for (const left of [start, start + 1])
      front.push(left - 3, left, left + 1, left - 3, left + 1, left - 2);
  });
  const tip = positions.length / 3;
  positions.push(0, 0.374, 1);
  normals.push(0, 0.56, 0.83);
  shades.push(1.08);
  front.push(tip - 3, tip, tip - 2, tip - 2, tip, tip - 1);
  return { positions, normals, shades, indices: [...front, ...front.slice().reverse()] };
};

export const GARDEN_LEAF = createGardenLeaf();
