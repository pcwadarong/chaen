// @vitest-environment node
import { expect, it } from 'vitest';

import { lathe } from '@/entities/walker/model/playcanvas/room-shapes';
import { box, cone, createShapeData, post } from '@/entities/walker/model/playcanvas/shape-batch';
import {
  encodeSurface,
  FINISH_TAG,
  SURFACE_SIZE,
} from '@/entities/walker/model/playcanvas/surface';

it('워커로 옮기는 정점은 긴 축을 따르는 목재 결, 별도 마감 번호와 보정한 법선을 보존해야 한다', () => {
  const batch = createShapeData();
  const shape = {
    positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
    normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
    indices: [0, 1, 2],
  };
  batch.add(shape, { color: '#f8a400', scale: [1, 4, 1], surface: 'wood', finish: 'brass' });
  batch.add(shape, { color: '#113355', bulb: 1 });
  const data = batch.pack();
  expect(data.indices).toEqual(Uint32Array.of(0, 1, 2, 3, 4, 5));
  expect(data.colors.slice(0, 4)).toEqual(
    Uint8Array.of(248, 164, 0, encodeSurface('wood') + FINISH_TAG.brass),
  );
  expect(data.colors[15]).toBe(2);
  expect(data.uvs[4]).toBeCloseTo(4 / SURFACE_SIZE.wood);
  expect(data.normals[2]).toBe(1);
  expect(data.positions[7]).toBe(4);
});

it('낮은 원탁 윗면의 목재 결은 상판 두께에 관계없이 두 방향 모두 실제 지름에 맞아야 한다', () => {
  const { add, data } = createShapeData();
  add(cone(0.49, 0.478, 0.072, 32), { color: '#d9924b', surface: 'wood' });
  for (const axis of [0, 1]) {
    const cap = data.uvs.filter(
      (_, i) => i % 2 === axis && data.normals[3 * Math.floor(i / 2) + 1] === 1,
    );
    expect((Math.max(...cap) - Math.min(...cap)) * SURFACE_SIZE.wood).toBeCloseTo(0.956);
  }
});

it('가는 목재 봉의 결은 길이 방향으로 흐르고 둘레에서 압축되거나 이음새가 벌어지지 않아야 한다', () => {
  for (const sides of [7, 8]) {
    const { add, data } = createShapeData();
    add(post(0.061, 1.5, sides), { color: '#d49c61', surface: 'wood', turn: [90, 35, 0] });
    const { uvs } = data;
    expect(Math.abs(uvs[0] - uvs[(sides + 1) * 2])).toBeCloseTo(1.5 / SURFACE_SIZE.wood);
    expect(uvs[1]).toBeCloseTo(uvs[sides * 2 + 1]);
    for (let i = 0; i < sides; i++) {
      const arc = (2 * Math.PI * 0.061) / sides;
      const length = Math.abs(uvs[2 * i + 1] - uvs[2 * i + 3]) * SURFACE_SIZE.wood;
      expect(length / arc).toBeGreaterThan(0.7);
      expect(length / arc).toBeLessThan(1.3);
    }
  }
});

it('널의 모서리를 깎아도 한 면 안에서는 모든 변에 같은 밀도로 무늬가 이어져야 한다', () => {
  const { add, data } = createShapeData();
  add(box(1.5, 0.08, 0.165, 0.024), { color: '#dc914b', surface: 'wood', scale: [2, 1, 0.9] });
  const { indices, positions, uvs } = data;
  indices.forEach((a, i) => {
    const b = indices[i % 3 === 2 ? i - 2 : i + 1];
    const length = Math.hypot(...[0, 1, 2].map(j => positions[3 * a + j] - positions[3 * b + j]));
    const uv = Math.hypot(uvs[2 * a] - uvs[2 * b], uvs[2 * a + 1] - uvs[2 * b + 1]);
    expect(uv * SURFACE_SIZE.wood).toBeCloseTo(length, 5);
  });
});

it('돔의 가느다란 목재 리브는 원점에서 멀어도 원주를 채우지 않고 지정한 단면 축을 따라야 한다', () => {
  const { add, data } = createShapeData();
  add(
    lathe(
      [
        [6, 1],
        [6, 0],
      ],
      1,
      90,
      92,
    ),
    { color: '#a46138', surface: 'wood', grainAxis: 'y' },
  );
  expect((data.uvs[2] - data.uvs[0]) * SURFACE_SIZE.wood).toBeCloseTo(1);
  expect((data.uvs[5] - data.uvs[1]) * SURFACE_SIZE.wood).toBeCloseTo((6 * Math.PI) / 90);
});

it('회전시킨 목재 단면이 중앙까지 닫혀도 옆면은 실제 둘레로, 윗면은 지름으로 펼쳐져야 한다', () => {
  const { add, data } = createShapeData();
  const radius = SURFACE_SIZE.wood / Math.PI;
  const profile = [
    [radius, 0],
    [radius, 0.1],
    [0, 0.1],
  ] as const;
  add(lathe(profile, 32), { color: '#d68b50', surface: 'wood' });
  for (const [normal, span] of [
    [0, 2 * Math.PI * radius],
    [1, 2 * radius],
  ]) {
    const u = data.uvs.filter(
      (_, i) => i % 2 === 0 && Math.abs(data.normals[(3 * i) / 2 + 1] - normal) < 1e-6,
    );
    expect((Math.max(...u) - Math.min(...u)) * SURFACE_SIZE.wood).toBeCloseTo(span);
  }
});
