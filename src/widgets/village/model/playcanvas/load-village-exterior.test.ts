/* @vitest-environment node */

import { type AppBase, type Entity, GraphNode } from 'playcanvas';
import { assert, describe, expect, it, vi } from 'vitest';

import { loadModel } from '@/shared/lib/playcanvas/load-model';
import { loadVillageExterior } from '@/widgets/village/model/playcanvas/load-village-exterior';
import { VILLAGE_PLACES } from '@/widgets/village/model/village-map';

vi.mock('@/shared/lib/playcanvas/load-model', () => ({ loadModel: vi.fn() }));

const app = {} as AppBase;
const gallery = '/models/village_gallery.v1.glb';
const workshops = '/models/village_workshops.v1.glb';

/** Meshopt가 위치와 배율을 저장한 건물들을 한 파일로 묶습니다. */
const createModel = (...ids: string[]) => {
  const root = new GraphNode();
  for (const id of ids) {
    const node = new GraphNode(id);
    node.setLocalPosition(0.25, 1, -0.5);
    node.setLocalScale(2, 2, 2);
    root.addChild(node);
  }
  return root as Entity;
};

describe('마을 외관', () => {
  it('두 파일을 함께 받아 압축 좌표를 복원하고 아틀리에만 바닥을 기준으로 90% 크기로 놓아야 한다', async () => {
    const files = new Map([
      [gallery, createModel('gallery', 'board')],
      [workshops, createModel('lab', 'studio', 'office')],
    ]);
    vi.mocked(loadModel).mockImplementation(async (_, path) => {
      const model = files.get(path);
      assert.isDefined(model);
      return model;
    });

    const loading = loadVillageExterior(app, new AbortController().signal);
    expect(loadModel).toHaveBeenCalledTimes(2);
    const { models, placed } = await loading;
    expect(placed).toEqual(new Set(['gallery', 'board', 'lab', 'studio', 'office']));
    expect(models).toHaveLength(2);
    for (const node of models.flatMap(model => model.children)) {
      const place = VILLAGE_PLACES.find(({ id }) => id === node.name);
      assert.isDefined(place);
      const position = node.getPosition();
      const scale = place.id === 'studio' ? 0.9 : 1;
      expect(position.x).toBeCloseTo(place.x + 0.25 * scale);
      expect(position.y).toBeCloseTo(place.floor + scale);
      expect(position.z).toBeCloseTo(place.z - 0.5 * scale);
      expect(node.getLocalScale().toArray()).toEqual([2 * scale, 2 * scale, 2 * scale]);
    }
  });

  it.each([
    { missing: '게시판', path: gallery, partial: ['gallery'], kept: ['lab', 'studio', 'office'] },
    { missing: '사무실', path: workshops, partial: ['lab', 'studio'], kept: ['gallery', 'board'] },
  ])(
    '$missing 노드가 빠진 모델만 버리고 다른 파일의 장소는 그대로 배치해야 한다',
    async ({ path, partial, kept }) => {
      const incomplete = createModel(...partial);
      const destroy = vi.spyOn(incomplete, 'destroy');
      const valid = createModel(...kept);
      vi.mocked(loadModel).mockImplementation(async (_, url) =>
        url === path ? incomplete : valid,
      );

      const { models, placed } = await loadVillageExterior(app, new AbortController().signal);
      expect(destroy).toHaveBeenCalledOnce();
      expect(models).toEqual([valid]);
      expect(placed).toEqual(new Set(kept));
    },
  );

  it('연구실·아틀리에·사무실 파일을 받지 못해도 갤러리와 게시판은 그대로 배치해야 한다', async () => {
    const valid = createModel('gallery', 'board');
    vi.mocked(loadModel).mockImplementation(async (_, path) => {
      if (path === workshops) throw new Error('404');
      return valid;
    });

    const { models, placed } = await loadVillageExterior(app, new AbortController().signal);
    expect(models).toEqual([valid]);
    expect(placed).toEqual(new Set(['gallery', 'board']));
  });

  it('받는 중에 마을을 떠나면 기본 도형을 만들지 않고 중단해야 한다', async () => {
    const signal = AbortSignal.abort('떠남');
    vi.mocked(loadModel).mockRejectedValue(signal.reason);
    await expect(loadVillageExterior(app, signal)).rejects.toBe(signal.reason);
  });
});
