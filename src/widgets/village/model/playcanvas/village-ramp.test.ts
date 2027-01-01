// @vitest-environment node
import { NullGraphicsDevice, PIXELFORMAT_RGBA8 } from 'playcanvas';
import { assert, expect, it } from 'vitest';

import type { DayTime } from '@/entities/scene/model/day-time';
import { SURFACE_KINDS } from '@/entities/walker/model/playcanvas/surface';
import { createRampTexture } from '@/widgets/village/model/playcanvas/village-ramp';
import type { VillageSeason } from '@/widgets/village/model/village-season';

const rows = [...SURFACE_KINDS, 'avatar'] as const;

/** 재질별 첫 칸과 마지막 칸에서 완전한 그늘과 양지의 RGB 배율을 읽습니다. */
const readRamp = (season: VillageSeason, time: DayTime) => {
  const device = new NullGraphicsDevice();
  const ramp = createRampTexture(device, season, time);
  try {
    expect(ramp.format).toBe(PIXELFORMAT_RGBA8);
    expect(ramp.mipmaps).toBe(false);
    expect(ramp.height).toBe(rows.length);
    const pixels: unknown = ramp.getSource();
    assert.instanceOf(pixels, Uint8Array);
    const stride = ramp.width * 4;
    expect(pixels.byteLength).toBe(stride * rows.length);
    return (kind: (typeof rows)[number]) => {
      const start = rows.indexOf(kind) * stride;
      const row = pixels.subarray(start, start + stride);
      return { shade: row.slice(0, 3), sun: row.slice(-4, -1) };
    };
  } finally {
    ramp.destroy();
    device.destroy();
  }
};

it('여름 아침에는 돌과 흙의 그늘이 푸른빛을 띠고 양지와 달라야 한다', () => {
  const morning = readRamp('summer', 'morning');
  for (const kind of ['stone', 'dirt'] as const) {
    const { shade, sun } = morning(kind);
    const [red, green, blue] = shade;
    expect(blue).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(red);
    expect(shade).not.toEqual(sun);
  }
});

it('같은 아침에도 잔디 그늘의 색은 여름과 겨울에 달라야 한다', () => {
  const summer = readRamp('summer', 'morning');
  const winter = readRamp('winter', 'morning');
  expect(summer('grass').shade).not.toEqual(winter('grass').shade);
});

it('여름에 노을이 지면 돌 그늘에서 초록빛에 대한 붉은빛의 비율이 아침보다 커야 한다', () => {
  const [r, g] = readRamp('summer', 'morning')('stone').shade;
  const [sunsetR, sunsetG] = readRamp('summer', 'sunset')('stone').shade;
  expect(sunsetR / sunsetG).toBeGreaterThan(r / g);
});
