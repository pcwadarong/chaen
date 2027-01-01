// @ts-check
/**
 * 갤러리와 마을의 GLB를 실시간 조명에 맞게 줄인다.  node scripts/optimize-rooms.mjs
 * 한 파일만 처리하려면 확장자 없이 이름을 덧붙인다.  node scripts/optimize-rooms.mjs village_workshops
 *
 * 원본은 `assets-src/rooms`에 있다. 빛을 구울 때 쓰던 두 번째 UV를 지우고, 묶음마다 정한 삼각형 수까지 합친다.
 * 앱이 메시를 이름으로 찾으므로 합치거나 이름을 바꾸지 않는다. 배포할 때는 바뀐 묶음과 건물의 버전을 각각 올린다.
 */
import { statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { joinPrimitives, meshopt, prune, unweld, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

import {
  DETAIL_LAYERS,
  EXTERIOR_UV_SPAN,
  SURFACE_KINDS,
} from '../src/entities/walker/model/playcanvas/surface.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUTS = {
  commercial_decor: 'v7',
  commercial_room: 'v7',
  // 세 전시실이 돌려 쓰는 램프, 벽등, 화분, 의자, 방석이다. 놓는 자리는 방 정보의 `props`에 있다.
  gallery_props: 'v3',
  illustration_decor: 'v5',
  illustration_room: 'v6',
  lobby: 'v7',
  photo_decor: 'v7',
  photo_room: 'v10',
  village_gallery: 'v9',
  village_workshops: 'v5',
};

/** 건물별로 캐시를 갱신한다. 앱의 village-exteriors.ts 경로도 함께 바꾼다.
 * @type {Record<string, Record<string, string>>}
 */
const PLACE_VERSIONS = {
  village_gallery: { gallery: 'v3', board: 'v2' },
  village_workshops: { office: 'v3', studio: 'v3', lab: 'v3' },
};

/**
 * 메시마다 남길 삼각형 수다. 적지 않은 메시는 그대로 둔다.
 * `round__paint`는 줄이면 각이 보이는 둥근 소품(걸린 화분, 렌즈)이라 일부러 적지 않는다.
 * 한 방의 소품을 모두 더해 6만 이하로 맞춘다(키트의 `전시장 3D 제작 규칙.md`).
 * @type {Record<string, Record<string, number>>}
 */
const TARGETS = {
  commercial_decor: { C13_figure: 7900, decor__paint: 6450 },
  commercial_room: { C01__cloth: 3600, props__satin: 3280, rug__cloth: 700 },
  gallery_props: { plant__paint: 4200 },
  illustration_decor: { check__dtex: 1000, decor__paint: 4850 },
  illustration_room: {
    props__paint: 3000,
    props__woven: 3000,
    wood__tex: 8000,
  },
  // 전구와 난간은 그대로 두고, 가지의 단면과 잎의 안쪽에서만 줄인다.
  lobby: { chandelier__metal: 10400, props__leaf: 7400 },
  photo_decor: { decor__paint: 8500 },
  // 마을 외관과 게시판은 내보낼 때 장식의 모서리를 줄이고 정점 색에 그늘을 담았다.
  village_gallery: {},
  village_workshops: {},
  photo_room: {
    props__paint: 5970,
    wood__tex: 2320,
  },
};
/** 코르크 결이 든 게시판과 앱이 그림을 입히는 메시만 UV를 남긴다. */
const TEXTURED = /^board$|__(cloth|tex|dtex)$|^snap__|_figure$|_screen/;
/** 모델 크기에 견준 오차의 상한이다. 목표 수에 못 미쳐도 모양이 이보다 달라지면 멈춘다. */
const MAX_ERROR = 0.004;
/** 줄일 때 지킬 속성과 무게다. 색이 다른 부품이 섞이지 않게 색을 가장 무겁게 본다. */
const ATTRIBUTE_WEIGHTS = { COLOR_0: 1, NORMAL: 0.5, TEXCOORD_0: 0.2 };

/** @param {import('@gltf-transform/core').Document} document */
const countTriangles = document =>
  document
    .getRoot()
    .listMeshes()
    .flatMap(mesh => mesh.listPrimitives())
    .reduce((sum, primitive) => sum + (primitive.getIndices()?.getCount() ?? 0) / 3, 0);

/**
 * 메시 하나를 목표 수까지 줄인다.
 * @param {import('@gltf-transform/core').Primitive} primitive
 * @param {number} target
 * @param {boolean} keepSeams 피규어의 머리와 옷에 옆 무늬가 섞이지 않도록 UV 경계를 지킨다.
 */
const simplify = (primitive, target, keepSeams) => {
  const position = primitive.getAttribute('POSITION');
  const indices = primitive.getIndices();
  if (!position || !indices || indices.getCount() / 3 <= target) return 0;

  const count = position.getCount();
  /** @param {import('@gltf-transform/core').Accessor} accessor */
  const toFloats = (accessor, size = accessor.getElementSize()) => {
    const out = new Float32Array(count * size);
    for (let index = 0; index < count; index += 1)
      out.set(accessor.getElement(index, []).slice(0, size), index * size);
    return out;
  };
  const kept = Object.entries(ATTRIBUTE_WEIGHTS).flatMap(([name, weight]) => {
    // 결을 다시 펼친 목재는 이전 UV로 감면 오차를 재야 모서리와 정점색이 그대로 남는다.
    const accessor =
      (name === 'TEXCOORD_0' && primitive.getAttribute('_LOD_UV')) || primitive.getAttribute(name);
    const size = name === 'TEXCOORD_0' ? 2 : 3;
    return accessor ? [{ data: toFloats(accessor, size), size, weight }] : [];
  });
  const stride = kept.reduce((sum, { size }) => sum + size, 0);
  const attributes = new Float32Array(count * stride);
  for (let index = 0; index < count; index += 1) {
    let offset = index * stride;
    kept.forEach(({ data, size }) => {
      attributes.set(data.subarray(index * size, (index + 1) * size), offset);
      offset += size;
    });
  }
  const [result, error] = MeshoptSimplifier.simplifyWithAttributes(
    new Uint32Array(/** @type {Uint16Array} */ (indices.getArray())),
    toFloats(position),
    3,
    attributes,
    stride,
    kept.flatMap(({ size, weight }) => Array(size).fill(weight)),
    null,
    target * 3,
    MAX_ERROR,
    keepSeams ? ['Prune'] : ['Permissive', 'Prune'],
  );
  indices.setArray(result);

  return error;
};

/**
 * 원본에서 부품마다 나눈 재질을 같은 메시 안에서만 묶는다. UV0은 무늬의 자리,
 * UV1은 무늬와 반사 표의 번호다. 정점 알파는 벽등의 밝기라 덮어쓰지 않는다.
 * @param {import('@gltf-transform/core').Document} document
 */
const packExterior = document => {
  const material = document.createMaterial('exterior').setMetallicFactor(0);
  for (const mesh of document.getRoot().listMeshes()) {
    const parts = mesh
      .listPrimitives()
      .filter(part => part.getMaterial()?.getName().startsWith('exterior.'));
    if (!parts.length) continue;
    for (const part of parts) {
      const name = part.getMaterial()?.getName().slice('exterior.'.length);
      // 형상으로 만든 기와와 색에 결이 구워진 문짝은 같은 광택만 주고 무늬를 겹치지 않는다.
      const finish = name === 'tile' ? 'roof' : name === 'bakedWood' ? 'wood' : name;
      const slot = SURFACE_KINDS.findIndex(kind => kind === finish);
      const layer = DETAIL_LAYERS.findIndex(kind => kind === name) + 1;
      const uv = part.getAttribute('TEXCOORD_0');
      if (slot < 0 || !uv?.getArray())
        throw new Error(`외관 재질 또는 UV 누락: ${mesh.getName()} ${name}`);
      // 모델러의 반복 UV를 0~1로 옮겨 좌표당 2바이트에 담는다. 범위를 벗어나면 잘라내지 않는다.
      const packed = Float32Array.from(uv.getArray(), value => {
        const at = value / EXTERIOR_UV_SPAN + 0.5;
        if (!(at >= 0 && at <= 1)) throw new Error(`외관 UV 범위 초과: ${name} ${value}`);
        return at;
      });
      part.setAttribute('TEXCOORD_0', uv.clone().setArray(packed));
      const tags = new Uint8Array(uv.getCount() * 2);
      for (let i = 0; i < tags.length; i += 2) {
        tags[i] = layer;
        tags[i + 1] = slot;
      }
      const codes = document
        .createAccessor()
        .setType('VEC2')
        .setArray(tags)
        .setNormalized(true)
        .setBuffer(uv.getBuffer());
      part.setAttribute('TEXCOORD_1', codes).setMaterial(material);
    }
    // 문 경첩, 시계 바늘, 돔의 회전축과 별도 발광체는 그대로 둔다.
    const rest = mesh.listPrimitives().filter(part => !parts.includes(part));
    const shell = joinPrimitives(parts);
    parts.forEach(part => part.dispose());
    mesh.addPrimitive(shell);
    rest.forEach(part => mesh.removePrimitive(part).addPrimitive(part));
  }
};

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/**
 * 이미 양자화된 외관에서 한 건물의 계층만 남긴다. 재양자화하면 경첩과 시계 축의 위치가 달라질 수 있다.
 * @param {string} source 압축한 마을 외관 묶음 경로
 * @param {string} id 장면 바로 아래의 건물 이름
 * @param {string} version 건물 하나의 배포 버전
 */
const writeVillagePlace = async (source, id, version) => {
  const document = await io.read(source);
  const scene = document.getRoot().listScenes()[0];
  for (const node of scene.listChildren()) {
    if (node.getName() !== id) scene.removeChild(node);
  }
  if (scene.listChildren().length !== 1) throw new Error(`외관 노드 확인 필요: ${id}`);
  await document.transform(prune({ keepAttributes: true, keepLeaves: true }));
  // 양자화로 새로 일치한 정점만 공유한다. 법선, 두 UV, 벽등 밝기 등 한 속성이라도 다르면 따로 남는다.
  // 게시판은 이 단계를 거치면 gzip 전송량이 오히려 늘어난다.
  if (id !== 'board') await document.transform(weld());
  const out = resolve(ROOT, `public/models/village_place_${id}.${version}.glb`);
  await io.write(out, document);
  console.log(`  ${id}: 삼각형 ${countTriangles(document)}, ${statSync(out).size}B`);
};

const requested = process.argv[2];
if (requested && !Object.hasOwn(OUTPUTS, requested))
  throw new Error(`등록되지 않은 모델: ${requested}`);

for (const [name, version] of Object.entries(OUTPUTS)) {
  if (requested && name !== requested) continue;
  const document = await io.read(resolve(ROOT, `assets-src/rooms/${name}.glb`));
  const before = countTriangles(document);
  const exterior = name.startsWith('village_');
  document
    .getRoot()
    .listNodes()
    .forEach(node => {
      const primitives = node.getMesh()?.listPrimitives() ?? [];
      primitives.forEach(primitive => primitive.setAttribute('TEXCOORD_1', null));
      if (!exterior && !TEXTURED.test(node.getName()))
        primitives.forEach(primitive => primitive.setAttribute('TEXCOORD_0', null));
    });
  if (exterior) packExterior(document);
  // 두 번째 UV의 이음매 때문에 갈라져 있던 점을 다시 붙인다.
  await document.transform(unweld(), weld());
  document
    .getRoot()
    .listNodes()
    .forEach(node => {
      const mesh = node.getMesh();
      const key = Object.keys(TARGETS[name]).find(prefix =>
        [node.getName(), mesh?.getName() ?? ''].some(value => value.startsWith(prefix)),
      );
      if (!mesh || !key) return;
      mesh.listPrimitives().forEach(primitive => {
        const from = (primitive.getIndices()?.getCount() ?? 0) / 3;
        const error = simplify(primitive, TARGETS[name][key], key === 'C13_figure');
        primitive.setAttribute('_LOD_UV', null);
        console.log(
          `  ${node.getName()}: ${from} → ${(primitive.getIndices()?.getCount() ?? 0) / 3} (오차 ${error.toFixed(4)})`,
        );
      });
    });
  await document.transform(
    unweld(),
    weld(),
    // 그림은 앱이 입혀서 GLB만 보면 UV가 안 쓰이는 것처럼 보인다. 지우면 에러 없이 그림만 사라진다.
    prune({ keepAttributes: true, keepLeaves: true }),
    meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',
      ...(exterior ? { quantizeTexcoord: 16 } : {}),
    }),
  );
  const out = resolve(ROOT, `public/models/${name}.${version}.glb`);
  await io.write(out, document);
  for (const [id, placeVersion] of Object.entries(PLACE_VERSIONS[name] ?? {})) {
    await writeVillagePlace(out, id, placeVersion);
  }
  console.log(
    `${name}: 삼각형 ${before} → ${countTriangles(document)}, ${(statSync(resolve(ROOT, `assets-src/rooms/${name}.glb`)).size / 1024).toFixed(0)}KB → ${(statSync(out).size / 1024).toFixed(0)}KB`,
  );
}
