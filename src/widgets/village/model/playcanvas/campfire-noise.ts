import {
  ADDRESS_REPEAT,
  FILTER_LINEAR,
  type GraphicsDevice,
  PIXELFORMAT_R8,
  Texture,
} from 'playcanvas';

/** Snowfight 공원의 불꽃과 불빛에 쓰는 같은 난수열입니다. */
const hash = (n: number) => {
  const value = Math.sin(n) * 43758.5453;
  return value - Math.floor(value);
};

/** 정수 격자의 양 끝에서 기울기가 0이 되도록 잇습니다. */
const smooth = (t: number) => t * t * (3 - 2 * t);

/** 시간 축의 두 난수 사이를 부드럽게 오갑니다. */
const valueNoise = (t: number) => {
  const i = Math.floor(t);
  const u = smooth(t - i);
  return hash(i * 127.1) * (1 - u) + hash((i + 1) * 127.1) * u;
};

/** 느린 일렁임에 빠른 깜박임과 간혹 불길이 잦아드는 순간을 겹칩니다. */
export const fireLevel = (t: number) => {
  const sway =
    0.85 +
    0.15 *
      (0.5 * Math.sin(t * 7.3) + 0.3 * Math.sin(t * 13.1 + 1.7) + 0.2 * Math.sin(t * 23.7 + 0.4));
  const flicker = valueNoise(t * 14) * 2 - 1;
  const dip = Math.max(0, (valueNoise(t * 2.7 + 5) - 0.8) / 0.2);
  return sway * (1 + 0.06 * flicker) * (1 - 0.22 * dip * dip);
};

const SIZE = 128;

/** 불길을 따라 위로 흘릴 이음매 없는 세 겹의 노이즈입니다. 밝기 한 채널만 올립니다. */
export const createFireNoise = (device: GraphicsDevice) => {
  const values = new Float64Array(SIZE * SIZE);
  for (const [cells, weight] of [
    [8, 0.55],
    [16, 0.3],
    [32, 0.15],
  ]) {
    const grid = Float64Array.from({ length: cells * cells }, (_, i) =>
      hash((i % cells) * 127.1 + Math.floor(i / cells) * 311.7 + cells * 17.3),
    );
    const axis = Array.from({ length: SIZE }, (_, i) => {
      const at = (i * cells) / SIZE;
      const from = Math.floor(at);
      return { from, to: (from + 1) % cells, blend: smooth(at - from) };
    });
    let index = 0;
    for (const row of axis) {
      const north = row.from * cells,
        south = row.to * cells;
      for (const { from, to, blend } of axis) {
        const top = grid[north + from] * (1 - blend) + grid[north + to] * blend;
        const bottom = grid[south + from] * (1 - blend) + grid[south + to] * blend;
        values[index++] += weight * (top * (1 - row.blend) + bottom * row.blend);
      }
    }
  }
  return new Texture(device, {
    name: 'campfire-noise',
    width: SIZE,
    height: SIZE,
    format: PIXELFORMAT_R8,
    mipmaps: false,
    minFilter: FILTER_LINEAR,
    magFilter: FILTER_LINEAR,
    addressU: ADDRESS_REPEAT,
    addressV: ADDRESS_REPEAT,
    levels: [Uint8Array.from(values, value => Math.round(value * 255))],
  });
};
