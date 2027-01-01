/* @vitest-environment node */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { SHARED_PROPS_MODEL } from '@/widgets/gallery-room/model/playcanvas/place-props';
import type { RoomSpec } from '@/widgets/gallery-room/model/room-spec';
import {
  GALLERY_FINISHES,
  texturedFinish,
} from '@/widgets/gallery-room/model/rooms/gallery-materials';
import { ROOM_SPECS } from '@/widgets/gallery-room/model/rooms/room-specs';

type GltfJson = {
  meshes: { primitives: { attributes: Record<string, number> }[] }[];
  nodes: { mesh?: number; name?: string }[];
};

const toPublicPath = (file: string) => path.join(process.cwd(), 'public', file);

/** GLB의 첫 덩어리는 압축하지 않은 JSON이라 바로 읽을 수 있습니다. */
const readMeshes = (file: string) => {
  const glb = readFileSync(toPublicPath(file));
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')) as GltfJson;

  return json.nodes.flatMap(({ mesh, name = '' }) =>
    mesh === undefined ? [] : [{ attributes: json.meshes[mesh].primitives[0].attributes, name }],
  );
};

describe.each(Object.entries(ROOM_SPECS) as [string, RoomSpec][])('%s 방', (_, spec) => {
  const { decor, maps, model } = spec.assets;
  const models = [model, SHARED_PROPS_MODEL, ...(decor ? [decor.model] : [])];

  it('받는 파일이 모두 public에 있어야 한다', () => {
    const files = [
      ...models,
      ...[...Object.values(maps), ...Object.values(decor?.maps ?? {})].map(map => map.path),
      ...Object.values(spec.backdrop?.maps ?? {}),
    ];

    files.forEach(file => expect(existsSync(toPublicPath(file)), file).toBe(true));
  });

  it('모든 메시에 면의 방향이 있어야 한다. 없으면 조명을 받지 못해 검게 보인다', () => {
    models.flatMap(readMeshes).forEach(({ attributes, name }) => {
      expect(attributes, name).toHaveProperty('NORMAL');
    });
  });

  it('그림을 입히는 메시에 그림 좌표가 있어야 한다. 모델을 줄이다 지워지면 그림만 조용히 사라진다', () => {
    const textured = models
      .flatMap(readMeshes)
      .filter(
        ({ name }) =>
          /__(cloth|d?tex)$|^snap__/.test(name) ||
          name === spec.figure?.mesh ||
          (decor?.screen && name.startsWith(decor.screen)),
      );

    expect(textured.length).toBeGreaterThan(0);
    textured.forEach(({ attributes, name }) =>
      expect(attributes, name).toHaveProperty('TEXCOORD_0'),
    );
  });

  it('놓는 소품이 모두 소품 파일에 있어야 한다', () => {
    const names = readMeshes(SHARED_PROPS_MODEL).map(({ name }) => name);

    spec.props.forEach(({ kind }) =>
      expect(
        names.some(name => name.startsWith(`${kind}_`)),
        kind,
      ).toBe(true),
    );
  });

  it('등, 전구, 물들일 색의 이름이 그 방에 놓인 메시와 맞아야 한다. 틀리면 등이 켜지지 않거나 색이 빠진다', () => {
    const kinds = spec.props.map(({ kind }) => kind);
    const names = [
      ...readMeshes(model),
      ...readMeshes(SHARED_PROPS_MODEL).filter(({ name }) =>
        kinds.some(kind => name.startsWith(`${kind}_`)),
      ),
    ].map(({ name }) => name);

    [spec.lamps, spec.glows, spec.tints]
      .flatMap(record => Object.keys(record ?? {}))
      .forEach(prefix =>
        expect(
          names.some(name => name.startsWith(prefix)),
          prefix,
        ).toBe(true),
      );
  });

  it('칠이 붙은 메시마다, 방 정보에 그 칠이 있어야 한다', () => {
    const kinds = spec.props.map(({ kind }) => kind);

    [
      ...readMeshes(model),
      ...(decor ? readMeshes(decor.model) : []),
      ...readMeshes(SHARED_PROPS_MODEL).filter(({ name }) =>
        kinds.some(kind => name.startsWith(`${kind}_`)),
      ),
    ].forEach(({ name }) => {
      const finish = /__(metal|satin|woven|paint|stone|leaf)$/.exec(name)?.[1];
      if (finish) expect(Object.keys(spec.finishes ?? {}), name).toContain(finish);
    });
  });
});

it('세 전시실의 앉는 가구는 같은 직물을 쓰고 한 방에서 같은 표면을 두 번 불러오지 않아야 한다', () => {
  const rooms: RoomSpec[] = Object.values(ROOM_SPECS);
  for (const { assets, finishes } of rooms) {
    const paths = [...Object.values(assets.maps), ...Object.values(assets.decor?.maps ?? {})].map(
      map => map.path,
    );
    expect(new Set(paths).size).toBe(paths.length);
    const cloth = finishes?.woven?.detail;
    assert.isDefined(cloth);
    expect(assets.maps[cloth.map]).toEqual(ROOM_SPECS.illustration.assets.maps.weave);
    expect(cloth).toEqual(ROOM_SPECS.illustration.finishes.woven.detail);
  }
});

it('가구의 직물을 공유해도 커머셜은 빛을 반사하는 대리석 타일을, 일러스트는 나무 마루를 유지해야 한다', () => {
  const { commission, illustration } = ROOM_SPECS;
  expect(commission.floor.kind).toBe('reflective');
  expect(commission.assets.maps[commission.floor.map].path).toContain('gallery_tile.');
  expect(illustration.assets.maps[illustration.floor.map].path).toContain('illustration_floor.');
});

it('실내의 직물은 체크와 러그의 색 그림이 있어도 공통 짜임을 쓰고 목재에는 짜임을 입히지 않아야 한다', () => {
  expect(texturedFinish('check')).toEqual(GALLERY_FINISHES.woven);
  expect(texturedFinish('rug')).toEqual(GALLERY_FINISHES.woven);
  expect(texturedFinish('wood')).toEqual({ kind: 'wood' });
  expect(texturedFinish('figure')).toBeUndefined();
});
