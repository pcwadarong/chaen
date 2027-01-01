/* @vitest-environment node */

import { getBounds, type Node, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { type AppBase, type Entity, GraphNode } from 'playcanvas';
import { assert, describe, expect, it, vi } from 'vitest';

import { loadModel } from '@/shared/lib/playcanvas/load-model';
import { loadVillageExterior } from '@/widgets/village/model/playcanvas/load-village-exterior';
import { fromPlace, VILLAGE_PLACES } from '@/widgets/village/model/village-map';

vi.mock('@/shared/lib/playcanvas/load-model', () => ({ loadModel: vi.fn() }));

const app = {} as AppBase;
const gallery = '/models/village_place_gallery.v1.glb';
const boardPath = '/models/village_place_board.v1.glb';
const officePath = '/models/village_place_office.v1.glb';
const studio = '/models/village_place_studio.v1.glb';
const lab = '/models/village_place_lab.v1.glb';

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

/** 배포할 압축 모델 파일을 풀어 마을이 이름으로 찾는 노드를 읽습니다. */
const readModelNodes = async (path: string) => {
  await MeshoptDecoder.ready;
  const document = await new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .read(`public${path}`);
  return document.getRoot().listNodes();
};

describe('마을 외관', () => {
  it.each([
    { id: 'gallery', path: gallery },
    { id: 'board', path: boardPath },
    { id: 'office', path: officePath },
    { id: 'studio', path: studio },
    { id: 'lab', path: lab },
  ])('$id 파일에는 해당 건물의 계층만 있어야 한다', async ({ id, path }) => {
    const nodes = await readModelNodes(path);
    expect(nodes.filter(node => !node.getParentNode()).map(node => node.getName())).toEqual([id]);
  });

  it('연구실을 분리해도 관측 돔과 망원경이 각각의 축으로 회전할 수 있어야 한다', async () => {
    const nodes = await readModelNodes(lab);
    const dome = nodes.find(node => node.getName() === 'lab-dome');
    const scope = nodes.find(node => node.getName() === 'lab-telescope');
    assert.exists(dome);
    assert.exists(scope);
    expect(scope.getParentNode()?.getParentNode()).toBe(dome);
  });

  // 건물마다 손잡이가 문짝 앞으로 돌출한 부분만 잽니다. 아틀리에는 마을 배율을 반영합니다.
  it.each([
    { id: 'gallery', shell: 'gallery', path: gallery, x: -0.147, front: 3.72 },
    { id: 'gallery', shell: 'gallery', path: gallery, x: 0.147, front: 3.72 },
    { id: 'office', shell: 'office-door', path: officePath, x: 0.5, front: 2.31 },
    { id: 'studio', shell: 'studio', path: studio, x: -0.306, front: 2.56 },
    { id: 'lab', shell: 'lab-shell', path: lab, x: 1.19, front: 2.51 },
  ])(
    '$id 문 앞에서 x=$x 손잡이는 캐릭터가 어깨 높이로 손을 뻗어 잡을 수 있어야 한다',
    async ({ id, shell, path, x, front }) => {
      const nodes = await readModelNodes(path);
      const node = nodes.find(item => item.getName() === shell);
      const position = node?.getMesh()?.listPrimitives()[0].getAttribute('POSITION');
      assert.exists(node);
      assert.exists(position);
      const scale = VILLAGE_PLACES.find(place => place.id === id)?.scale ?? 1;
      const m = node.getWorldMatrix();
      const ys: number[] = [];
      for (let i = 0; i < position.getCount(); i++) {
        const [a, b, c] = position.getElement(i, [0, 0, 0]);
        const [u, v, w] = [0, 1, 2].map(
          k => scale * (m[k] * a + m[k + 4] * b + m[k + 8] * c + m[k + 12]),
        );
        if (Math.abs(u - x) < 0.09 && v > 0.4 && v < 1.8 && w > front) ys.push(v);
      }
      expect(ys.length).toBeGreaterThan(0);
      const high = Math.max(...ys),
        low = Math.min(...ys);
      // 기본 리그의 위팔 관절은 마을에서 0.82m에 위치합니다.
      expect(low).toBeLessThan(0.82);
      expect(high).toBeGreaterThan(0.82);
      expect(high - low).toBeLessThan(0.6);
    },
  );

  it('따로 압축한 게시판은 바닥에 닿고 지붕이 마을의 충돌 범위 안에 있어야 한다', async () => {
    const nodes = await readModelNodes(boardPath);
    const board = nodes.find(node => node.getName() === 'board');
    assert.exists(board);
    const place = VILLAGE_PLACES.find(({ id }) => id === 'board');
    assert.exists(place);
    const { min, max } = getBounds(board);
    expect(min[1]).toBeCloseTo(0, 2);
    expect(max[1]).toBeCloseTo(place.height, 1);
    expect(Math.max(-min[0], max[0])).toBeLessThanOrEqual(place.roof.halfX);
    expect(Math.max(-min[2], max[2])).toBeLessThanOrEqual(place.roof.halfZ);
  });

  it('게시판을 압축해도 코르크 결을 그릴 내장 이미지와 가로·세로 좌표가 남아야 한다', async () => {
    const nodes = await readModelNodes(boardPath);
    const board = nodes.find(node => node.getName() === 'board')?.getMesh();
    const surface = board?.listPrimitives()[0];
    const uv = surface?.getAttribute('TEXCOORD_0');
    assert.exists(uv);
    expect(uv.getCount()).toBe(surface?.getAttribute('POSITION')?.getCount());
    const [minU, minV] = uv.getMinNormalized([]);
    const [maxU, maxV] = uv.getMaxNormalized([]);
    expect(maxU).toBeGreaterThan(minU);
    expect(maxV).toBeGreaterThan(minV);

    const material = surface?.getMaterial();
    const texture = material?.getBaseColorTexture();
    assert.exists(texture);
    expect(material?.getBaseColorTextureInfo()?.getTexCoord()).toBe(0);
    expect(texture.getURI()).toBe('');
    expect(texture.getImage()?.byteLength).toBeGreaterThan(0);
  });

  it.each([
    { place: '아틀리에', shell: 'studio', path: studio },
    { place: '사무실', shell: 'office-shell', path: officePath },
  ])(
    '압축한 $place 외관에는 벽등의 전구, 빛이 번지는 벽, 빛이 닿지 않는 곳의 세기가 남아야 한다',
    async ({ shell, path }) => {
      const nodes = await readModelNodes(path);
      const exterior = nodes.find(node => node.getName() === shell);
      const primitives = exterior?.getMesh()?.listPrimitives();
      assert.exists(primitives);
      expect(primitives).toHaveLength(1);
      expect(primitives[0].getMaterial()?.getName()).toBe('paint');
      const colors = primitives[0].getAttribute('COLOR_0');
      assert.exists(colors);
      expect(colors.getType()).toBe('VEC4');
      const strength = new Set<number>();
      for (let i = 0; i < colors.getCount(); i++) strength.add(colors.getElement(i, [])[3]);
      expect(strength.has(0)).toBe(true);
      expect(strength.has(1)).toBe(true);
      expect(strength.size).toBeGreaterThan(2);
    },
  );

  it('안내 토끼를 압축해도 한 메시에서 머리, 양쪽 귀와 네 발을 따로 움직일 수 있어야 한다', async () => {
    const nodes = await readModelNodes('/models/guide-rabbit.v1.glb');
    const rabbit = nodes.find(node => node.getSkin());
    assert.exists(rabbit);
    const joints = rabbit
      .getSkin()!
      .listJoints()
      .map(joint => joint.getName());
    expect(joints).toEqual(
      expect.arrayContaining([
        'Body',
        'Head',
        'Ear.L',
        'Ear.R',
        'Front.L',
        'Front.R',
        'Back.L',
        'Back.R',
        'Tail',
      ]),
    );
    const primitives = rabbit.getMesh()!.listPrimitives();
    expect(primitives).toHaveLength(1);
    const weights = primitives[0].getAttribute('WEIGHTS_0');
    assert.exists(weights);
    for (let i = 0; i < weights.getCount(); i++) {
      const sum = weights.getElement(i, []).reduce((total, value) => total + value, 0);
      expect(sum).toBeCloseTo(1, 2);
    }
  });

  it('압축한 사무실의 문짝은 왼쪽 경첩을 중심으로 손잡이와 함께 안쪽으로 열려야 한다', async () => {
    const nodes = await readModelNodes(officePath);
    const hinge = nodes.find(node => node.getName() === 'office-hinge');
    assert.exists(hinge);
    const door = hinge.listChildren().find(node => node.getName() === 'office-door');
    assert.exists(door);
    const closed = getBounds(door);
    expect(closed.max[0]).toBeGreaterThan(0.55);
    expect(closed.min[0]).toBeCloseTo(hinge.getTranslation()[0], 1);
    hinge.setRotation([0, Math.sin(Math.PI / 8), 0, Math.cos(Math.PI / 8)]);
    const open = getBounds(door);
    expect(open.min[2]).toBeLessThan(closed.min[2] - 0.65);
    expect(open.max[0]).toBeLessThan(closed.max[0] - 0.15);
  });

  it('압축한 사무실에는 시침과 분침을 따로 돌릴 수 있도록 각 회전축에 바늘이 남아야 한다', async () => {
    const nodes = await readModelNodes(officePath);
    const office = nodes.find(node => node.getName() === 'office');
    assert.exists(office);
    for (const name of ['office-hour', 'office-minute']) {
      const pivot: Node | undefined = office.listChildren().find(node => node.getName() === name);
      assert.exists(pivot);
      expect(pivot.listChildren().some(child => child.getMesh())).toBe(true);
    }
  });

  it.each(VILLAGE_PLACES)(
    '$id만 받아 압축 좌표를 바닥 중심에서 회전하고 건물 배율을 적용해야 한다',
    async place => {
      const model = createModel(place.id);
      vi.mocked(loadModel).mockClear().mockResolvedValue(model);
      const signal = new AbortController().signal;
      const result = await loadVillageExterior(app, place.id, signal);
      expect(loadModel).toHaveBeenCalledExactlyOnceWith(
        app,
        '/models/village_place_' + place.id + '.v1.glb',
        signal,
        null,
      );
      expect(result.model).toBe(model);
      expect(result.id).toBe(place.id);
      const node = model.children[0];
      const position = node.getPosition();
      const scale = place.id === 'studio' ? 0.9 : 1;
      const center = fromPlace(place, { x: 0.25 * scale, z: -0.5 * scale });
      expect(node.getLocalEulerAngles().y).toBeCloseTo(place.turn);
      expect(position.x).toBeCloseTo(center.x);
      expect(position.y).toBeCloseTo(place.floor + scale);
      expect(position.z).toBeCloseTo(center.z);
      expect(node.getLocalScale().toArray()).toEqual([2 * scale, 2 * scale, 2 * scale]);
    },
  );

  it('목적지 노드가 없으면 잘못된 모델을 버리고 해당 건물은 기본 도형으로 남겨야 한다', async () => {
    const incomplete = createModel('gallery');
    const destroy = vi.spyOn(incomplete, 'destroy');
    vi.mocked(loadModel).mockResolvedValue(incomplete);
    expect(await loadVillageExterior(app, 'board', new AbortController().signal)).toEqual({
      id: 'board',
      model: null,
    });
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('연구실 파일을 받지 못해도 다음에 도착하는 갤러리를 배치할 수 있어야 한다', async () => {
    const valid = createModel('gallery');
    vi.mocked(loadModel).mockRejectedValueOnce(new Error('404')).mockResolvedValueOnce(valid);
    const { signal } = new AbortController();
    expect((await loadVillageExterior(app, 'lab', signal)).model).toBeNull();
    expect((await loadVillageExterior(app, 'gallery', signal)).model).toBe(valid);
  });

  it('받는 중에 마을을 떠나면 기본 도형을 만들지 않고 중단해야 한다', async () => {
    const controller = new AbortController();
    const pending = loadVillageExterior(app, 'office', controller.signal);
    controller.abort();
    await expect(pending).rejects.toBe(controller.signal.reason);
  });
});
