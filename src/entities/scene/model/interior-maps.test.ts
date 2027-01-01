/* @vitest-environment node */

import { readFile } from 'node:fs/promises';

import { expect, it } from 'vitest';

import { INTERIOR_MAPS, WINDOW_VIEWS } from '@/entities/scene/model/interior-maps';

it.each([
  { name: 'floor', path: INTERIOR_MAPS.floor.path, width: 1024, height: 1024 },
  ...Object.entries(WINDOW_VIEWS).map(([time, path]) => ({
    name: `window_${time}`,
    path,
    width: 1164,
    height: 1344,
  })),
])(
  '$name 실내 그림은 원본 해상도와 모든 밉을 갖춘 sRGB ETC1S여야 한다',
  async ({ name, path, width, height }) => {
    expect(path).toMatch(new RegExp(`^/textures/illustration_${name}\\.v\\d+\\.ktx2$`));
    const data = await readFile(`public${path}`);
    expect(data.subarray(0, 12).toString('hex')).toBe('ab4b5458203230bb0d0a1a0a');
    expect(data.readUInt32LE(20)).toBe(width);
    expect(data.readUInt32LE(24)).toBe(height);
    const descriptor = data.readUInt32LE(48);
    expect(data[descriptor + 12]).toBe(163); // KHR_DF_MODEL_ETC1S
    expect(data[descriptor + 14]).toBe(2); // KHR_DF_TRANSFER_SRGB

    const levels = data.readUInt32LE(40);
    expect(levels).toBe(Math.floor(Math.log2(Math.max(width, height))) + 1);
    // KTX2 헤더 다음에 밉마다 24바이트씩 시작 위치와 압축 전후 길이가 기록됩니다.
    for (let level = 0; level < levels; level++) {
      const entry = 80 + level * 24;
      const start = data.readBigUInt64LE(entry);
      const length = data.readBigUInt64LE(entry + 8);
      expect(length).toBeGreaterThan(0n);
      expect(start + length).toBeLessThanOrEqual(BigInt(data.length));
    }
  },
);
