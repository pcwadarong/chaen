/* @vitest-environment node */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { Matrix4, Vector3 } from 'three';

import { GALLERY_SHOWN_HALL_IDS } from '@/entities/gallery/model/halls';
import { FIGURE } from '@/entities/walker/model/figure-dimensions';
import {
  GALLERY_FINISHES,
  GALLERY_MAPS,
} from '@/widgets/gallery-room/model/rooms/gallery-materials';
import { LOBBY_SPEC } from '@/widgets/gallery-room/model/rooms/lobby-spec';

type GltfJson = {
  meshes: { primitives: { attributes: Record<string, number> }[] }[];
  nodes: { mesh?: number; name?: string }[];
};

const toPublicPath = (file: string) => path.join(process.cwd(), 'public', file);

/** GLB의 첫 덩어리는 압축하지 않은 JSON이라 바로 읽을 수 있습니다. */
const readMeshes = () => {
  const glb = readFileSync(toPublicPath(LOBBY_SPEC.assets.model));
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')) as GltfJson;

  return new Map(
    json.nodes.flatMap(({ mesh, name = '' }) =>
      mesh === undefined ? [] : [[name, json.meshes[mesh].primitives[0].attributes] as const],
    ),
  );
};

describe('로비', () => {
  it('로비와 전시실에서 같은 칠과 금속은 같은 광택과 반사 기준을 써야 한다', () => {
    expect(LOBBY_SPEC.finishes.metal).toEqual(GALLERY_FINISHES.metal);
    expect(LOBBY_SPEC.finishes.paint).toEqual(GALLERY_FINISHES.paint);
  });

  it('로비의 카펫과 전시실 천은 같은 직조 무늬와 강도를 써야 한다', () => {
    expect(readMeshes().get('props__woven')).toHaveProperty('COLOR_0');
    expect(LOBBY_SPEC.assets.maps.weave).toEqual(GALLERY_MAPS.weave);
    expect(LOBBY_SPEC.finishes.woven).toEqual(GALLERY_FINISHES.woven);
  });

  it('받는 파일이 모두 public에 있어야 한다', () => {
    [
      LOBBY_SPEC.assets.model,
      ...Object.values(LOBBY_SPEC.assets.maps).map(map => map.path),
      ...Object.values(LOBBY_SPEC.backdrop.maps),
    ].forEach(file => expect(existsSync(toPublicPath(file)), file).toBe(true));
  });

  it('여는 관마다 문이 하나씩 있고, 모델에 그 문의 열린 모습과 닫힌 모습과 줄과 테두리가 있어야 한다', () => {
    const meshes = readMeshes();

    expect(LOBBY_SPEC.doors.map(({ hallId }) => hallId).sort()).toEqual(
      [...GALLERY_SHOWN_HALL_IDS].sort(),
    );
    LOBBY_SPEC.doors.forEach(({ hallId }) =>
      [
        'door_open__metal_',
        'door_open__paint_',
        'door_shut__metal_',
        'door_shut__paint_',
        'focus_',
        'glow_door_',
        'glow_hall_',
        'rope_',
      ].forEach(prefix =>
        expect(meshes.has(`${prefix}${hallId}`), `${prefix}${hallId}`).toBe(true),
      ),
    );
    ['chandelier__metal', 'focus_booth', 'glow_chandelier'].forEach(name =>
      expect(meshes.has(name), name).toBe(true),
    );
  });

  it('세 관의 문을 열거나 닫아도 양쪽 손잡이의 높이가 어깨 바로 위에 유지되어야 한다', async () => {
    await MeshoptDecoder.ready;
    const doc = await new NodeIO()
      .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
      .read(toPublicPath(LOBBY_SPEC.assets.model));
    const nodes = doc.getRoot().listNodes();
    for (const { hallId, label, pick } of LOBBY_SPEC.doors) {
      for (const state of ['open', 'shut']) {
        const name = 'door_' + state + '__metal_' + hallId;
        const node = nodes.find(part => part.getName() === name);
        const points = node?.getMesh()?.listPrimitives()[0].getAttribute('POSITION');
        if (!node || !points) throw new Error(name + ' 금속 부품이 없습니다.');
        const matrix = new Matrix4().fromArray(node.getWorldMatrix());
        const point = new Vector3();
        const heights: number[][] = [[], []];
        // 문짝 안쪽 끝에 붙은 금속만 봅니다. 바닥의 보호판과 바깥쪽 경첩은 제외합니다.
        for (let i = 0; i < points.getCount(); i++) {
          point.fromArray(points.getElement(i, [0, 0, 0])).applyMatrix4(matrix);
          const dx = point.x - label[0];
          const y = point.y - pick.min[1];
          const inner =
            state === 'open' ? point.z < LOBBY_SPEC.bounds.back - 0.5 : Math.abs(dx) < 0.2;
          if (inner && y > 0.25) heights[dx < 0 ? 0 : 1].push(y);
        }
        for (const side of heights) {
          const mean = side.reduce((sum, h) => sum + h, 0) / side.length;
          expect(mean, name).toBeGreaterThan(FIGURE.shoulder);
          expect(mean, name).toBeLessThan(FIGURE.shoulder + 0.1);
        }
      }
    }
  });

  it('모델의 칠마다 정한 값이 있어야 한다. 없으면 로비가 열리지 않는다', () => {
    [...readMeshes().keys()]
      .filter(name => name.startsWith('props__'))
      .forEach(name => expect(LOBBY_SPEC.finishes).toHaveProperty(name.slice('props__'.length)));
  });

  it('모든 메시에 면의 방향이 있고, 나무에는 그림 좌표가 있어야 한다', () => {
    const meshes = readMeshes();

    meshes.forEach((attributes, name) => expect(attributes, name).toHaveProperty('NORMAL'));
    expect(meshes.get('wood__tex')).toHaveProperty('TEXCOORD_0');
  });
});
