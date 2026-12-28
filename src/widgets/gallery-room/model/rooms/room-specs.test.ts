/* @vitest-environment node */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { SHARED_PROPS_MODEL } from '@/widgets/gallery-room/model/playcanvas/place-props';
import type { RoomSpec } from '@/widgets/gallery-room/model/room-spec';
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
      ...readMeshes(SHARED_PROPS_MODEL).filter(({ name }) =>
        kinds.some(kind => name.startsWith(`${kind}_`)),
      ),
    ].forEach(({ name }) => {
      const finish = /__(metal|satin|woven)$/.exec(name)?.[1];
      if (finish) expect(Object.keys(spec.finishes ?? {}), name).toContain(finish);
    });
  });
});
