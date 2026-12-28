import { heightAt } from '@/widgets/village/model/village-ground';
import { VILLAGE_PLAZA } from '@/widgets/village/model/village-map';
import { scatter } from '@/widgets/village/model/village-rocks';

const SANDSTONE = [0xe6c49c, 0xefd2ac, 0xdec0a7, 0xf2d8b5, 0xe5c4a1, 0xd9b59b, 0xedd4bd];
/** 각 띠의 칸 수는 같은 원주를 나누도록 모두 96의 약수로 잡습니다. 마지막 띠가 경계석입니다. */
const COUNTS = [8, 12, 16, 24, 24, 32, 32, 48];
const STEPS = 96;
const STEP = (Math.PI * 2) / STEPS;
const CURB = 0.24;

/**
 * 광장 전체가 한 장인 메시입니다. 원주마다 줄눈의 정점을 한 번 만들고,
 * 이웃한 칸의 둥근 모서리가 같은 줄눈까지 내려오도록 잇습니다.
 */
export const createPlazaStones = () => {
  const { x, z, radius } = VILLAGE_PLAZA;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const colors: number[] = [];
  const width = (radius - CURB) / COUNTS.length;

  /** 극좌표에서 경사 방향을 따라 법선을 기울입니다. */
  const vertex = (r: number, a: number, y: number, tint: number, radial = 0, tangent = 0) => {
    const s = Math.sin(a);
    const c = Math.cos(a);
    const px = x + s * r;
    const pz = z + c * r;
    positions.push(px, heightAt(px, pz) + y, pz);
    normals.push(
      s * radial + c * tangent,
      Math.sqrt(1 - radial ** 2 - tangent ** 2),
      c * radial - s * tangent,
    );
    colors.push(tint >> 16, (tint >> 8) & 255, tint & 255, 255);
    return positions.length / 3 - 1;
  };

  const radii = [...COUNTS.map((_, i) => width * (i + 1)), radius];
  // 중심에 가까운 두 원은 호가 짧아 모서리끼리 겹치지 않도록 점을 덜 둡니다.
  const seams = radii.map((r, row) => {
    const count = row === 0 ? 32 : row === 1 ? 48 : STEPS;
    return Array.from({ length: count }, (_, i) =>
      vertex(r, (i * Math.PI * 2) / count, r === radius ? -0.095 : -0.012, 0xdba968),
    );
  });

  /** 윗면, 빛을 받는 둥근 모서리, 줄눈을 잇습니다. 모퉁이는 두 점이 줄눈 한 점으로 모입니다. */
  const connect = (center: number, rim: [number, number, number][]) => {
    rim.forEach(([a, b, c], i) => {
      const [d, e, f] = rim[(i + 1) % rim.length];
      indices.push(center, a, d, a, b, d, d, b, e, b, c, e);
      if (c !== f) indices.push(e, c, f);
    });
  };

  const hub = vertex(0, 0, 0.013, SANDSTONE[1]);
  connect(
    hub,
    seams[0].map((joint, i) => [
      vertex(width - 0.047, (i * Math.PI * 2) / seams[0].length, 0.013, SANDSTONE[1]),
      vertex(width - 0.016, (i * Math.PI * 2) / seams[0].length, -0.002, SANDSTONE[1], 0.58),
      joint,
    ]),
  );

  COUNTS.forEach((count, ring) => {
    const span = STEPS / count;
    for (let i = 0; i < count; i += 1) {
      const start = i * span + (ring % 2 ? Math.floor(span / 2) : 0);
      const seed = ring * STEPS + i;
      const top = ring === COUNTS.length - 1 ? 0.07 : 0.012 + scatter(seed, 1) * 0.006;
      const tint = SANDSTONE[Math.floor(scatter(seed, 2) * SANDSTONE.length)];
      const edgeTint = tint - 0x141414;
      const center = vertex(
        (radii[ring] + radii[ring + 1]) / 2,
        (start + span / 2) * STEP,
        top,
        tint + 0x070707,
      );
      const rim: [number, number, number][] = [];

      // 바깥 호와 안쪽 호를 반대로 돌며 양 끝에서 모서리를 한 번 더 꺾습니다.
      for (const side of [1, -1]) {
        const row = side === 1 ? ring + 1 : ring;
        const r = radii[row];
        const stride = STEPS / seams[row].length;
        for (let j = 0; j <= span; j += stride) {
          const step = (start + (side === 1 ? j : span - j)) % STEPS;
          const end = j === 0 ? -side : j === span ? side : 0;
          const angle = step * STEP;
          const joint = seams[row][step / stride];
          // 줄눈은 공유하되 모서리마다 닳은 폭이 다르고 안쪽으로 갈수록 돌색이 밝아집니다.
          const wear = scatter(seed, 3 + j + row * STEPS);
          const gap = 0.025 + wear * 0.014;
          const bevel = gap + 0.029;
          const rounded = bevel + 0.043;
          const cut = gap + 0.062;
          const shade = tint - Math.round(wear * 10) * 0x010101;
          /** 반지름 방향으로 이어지는 돌 옆면입니다. */
          const corner = (): [number, number, number] => [
            vertex(r - side * rounded, angle - (end * bevel) / r, top, shade),
            vertex(r - side * cut, angle - (end * gap) / r, top - 0.015, edgeTint, 0, end * 0.51),
            joint,
          ];
          if (j === 0) rim.push(corner());
          rim.push([
            vertex(r - side * bevel, angle - (end * rounded) / r, top, shade),
            vertex(r - side * gap, angle - (end * cut) / r, top - 0.015, edgeTint, side * 0.51),
            joint,
          ]);
          if (j === span) rim.push(corner());
        }
      }
      connect(center, rim);
    }
  });
  return { colors, indices, normals, positions };
};
