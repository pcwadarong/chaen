// @vitest-environment node
import { GraphNode } from 'playcanvas';
import { expect, it, onTestFinished, vi } from 'vitest';

import { createClosetColors, tintIris, tintSkin } from '@/entities/character/lib/closet-colors';
import { defaultLook } from '@/entities/character/model/closet';

it('홍채를 파란색으로 바꾸면 갈색 결의 명암은 남고 동공과 하이라이트는 유지된다', () => {
  const pixels = new Uint8ClampedArray([
    41, 23, 31, 255, 255, 255, 250, 255, 98, 46, 21, 255, 215, 142, 50, 255,
  ]);
  tintIris(pixels, 'blue');
  expect(Array.from(pixels.slice(0, 8))).toEqual([41, 23, 31, 255, 255, 255, 250, 255]);
  expect(pixels[10]).toBeGreaterThan(pixels[8]);
  expect(pixels[14]).toBeGreaterThan(pixels[10]);
  expect(pixels[15]).toBe(255);
});

it('피부를 짙게 바꿔도 볼의 붉은 기와 하이라이트, 투명도가 남아야 한다', () => {
  const pixels = new Uint8ClampedArray([
    255, 218, 194, 255, 255, 169, 160, 192, 255, 235, 218, 255,
  ]);
  tintSkin(pixels, 'deep');
  expect(pixels[0]).toBeLessThan(170);
  expect(pixels[4] - pixels[5]).toBeGreaterThan(pixels[0] - pixels[1]);
  expect(pixels[9]).toBeGreaterThan(pixels[1]);
  expect(pixels[7]).toBe(192);
});

it('피부색이 바뀌면 쌍꺼풀과 입술 선을 함께 보정하고 눈동자와 치아는 보존해야 한다', () => {
  const original = { width: 1024, height: 1024 } as ImageBitmap;
  const material = {
    image: original,
    dye: undefined,
    name: 'face',
    color: [1, 1, 1] as [number, number, number],
    metalness: 0,
    roughness: 1,
    doubleSided: false,
  };
  const dye = createClosetColors([{ node: new GraphNode('Eyes_A_Round'), material }])!;
  // 얼굴 아틀라스에서 각 부위가 실제로 참조하는 좌표의 밝기를 추적합니다.
  const samples = [
    [96, 944], // 쌍꺼풀
    [320, 528], // 입술 선 위쪽
    [320, 848], // 입술 선 아래쪽
    [192, 688], // 눈썹
    [256, 256], // 홍채
    [64, 248], // 함박웃음의 치아
    [64, 688], // 속눈썹
  ];
  const values = samples.map(() => 145);
  const sampleRegion = (x: number, y: number, width: number, height: number) => ({
    x,
    y,
    width,
    height,
    data: new Uint8ClampedArray([233, 145, 113, 255]),
  });
  const context = {
    canvas: {},
    drawImage: vi.fn(),
    getImageData: sampleRegion,
    putImageData: ({ x, y, width, height, data }: ReturnType<typeof sampleRegion>) => {
      samples.forEach(([u, v], i) => {
        if (u >= x && u < x + width && v >= y && v < y + height) values[i] = data[1];
      });
    },
  };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  dye({ ...defaultLook, skinColor: 'deep' });
  expect(values.slice(0, 4).every(value => value < 145)).toBe(true);
  expect(values.slice(4)).toEqual([145, 145, 145]);
  dye(defaultLook);
  expect(material.dye).toBeUndefined();
  expect(material.image).toBe(original);
});
