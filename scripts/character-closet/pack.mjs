/**
 * 저장소 루트에서 node scripts/character-closet/pack.mjs로 옷장 파일을 재생성한다.
 * 하의 S03은 A1을 내보낸 다음 balloon.mjs로 별도 생성한다.
 * Node.js 26과 unzip이 필요하다. URL을 장기 캐시할 때는 배포 경로 버전도 함께 올린다.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { closetModel, initialFaceNames } from '../../src/entities/character/model/closet.ts';

const source = new URL('../../assets-src/character/', import.meta.url);
/** 미리 불러올 때 쓰는 경로에 모델을 써서 캐시 버전이 어긋나지 않게 합니다. */
const writeModel = async (id, bytes) => {
  const file = new URL('../../public' + closetModel(id).url, import.meta.url);
  await mkdir(new URL('.', file), { recursive: true });
  await writeFile(file, bytes);
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});

/** 원본의 양자화와 압축을 해석한 문서를 반환한다. */
export const readModel = async bytes => {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  return io.readBinary(bytes);
};

/** 얼굴 파츠는 피부와 같은 아틀라스에서 각자의 고정된 좌표를 사용한다. */
const uvKey = (uv, i) => uv.getElement(i, []).join(',');

/** 각 착장에 이미 합쳐진 표정만 걷어내고, 옷으로 가려진 피부 마스크와 코는 보존한다. */
const stripExpression = (mesh, base) => {
  const { parts } = mesh.getExtras();
  const cut = parts.filter(name => /^(Brows_|Mouth_)/.test(name));
  assert.equal(cut.length, 2);
  const coordinates = new Set();
  let vertexCount = 0,
    indexCount = 0;
  for (const name of cut) {
    const primitive = base
      .listNodes()
      .find(n => n.getName() === name)
      .getMesh()
      .listPrimitives()[0];
    const uv = primitive.getAttribute('TEXCOORD_0');
    for (let i = 0; i < uv.getCount(); i++) coordinates.add(uvKey(uv, i));
    vertexCount += uv.getCount();
    indexCount += primitive.getIndices().getCount();
  }
  const [p] = mesh.listPrimitives(),
    uv = p.getAttribute('TEXCOORD_0');
  const marked = Array.from({ length: uv.getCount() }, (_, i) => coordinates.has(uvKey(uv, i)));
  assert.equal(marked.filter(Boolean).length, vertexCount);
  const indices = p.getIndices().getArray();
  for (let i = 0; i < indices.length; i += 3) {
    assert.equal(marked[indices[i]], marked[indices[i + 1]]);
    assert.equal(marked[indices[i]], marked[indices[i + 2]]);
  }
  const kept = indices.filter(i => !marked[i]);
  assert.equal(indices.length - kept.length, indexCount);
  p.setIndices(p.getIndices().clone().setArray(kept));
  compactPrimitive(p);
  p.getIndices().setBuffer(p.getAttribute('POSITION').getBuffer());
  mesh.setExtras({ ...mesh.getExtras(), parts: parts.filter(name => !cut.includes(name)) });
};

/** 베이스가 뼈를 움직이므로 의상과 머리, 추가 표정은 고유 모프와 원본 클립 길이만 유지한다. */
const removeNodes = (root, remove, kind) => {
  for (const clip of root.listAnimations()) {
    const channels = clip.listChannels();
    const remaining = channels.filter(ch => !remove.has(ch.getTargetNode()));
    // 선택 이미지는 의상 파일만 열어 대기 자세를 재생한다.
    const fullPose = kind === 'base' || (kind === 'outfit' && clip.getName() === 'idle');
    const keep = fullPose ? remaining : remaining.filter(ch => ch.getTargetPath() === 'weights');
    // glTF에는 빈 클립을 쓸 수 없다. 모프가 없는 구간도 믹서가 길이를 읽도록 한 채널을 남긴다.
    if (kind !== 'static' && !keep.length) keep.push(remaining[0]);
    for (const channel of channels) {
      if (kind === 'static' || !keep.includes(channel)) channel.dispose();
    }
    const used = new Set(clip.listChannels().map(channel => channel.getSampler()));
    for (const sampler of clip.listSamplers()) {
      if (!used.has(sampler)) sampler.dispose();
    }
    if (kind === 'static') clip.dispose();
  }
  for (const node of remove) node.dispose();
};

/** 첫 화면 표정만 공용 리그에 두고 다른 표정과 기본 착장도 별도 파일로 묶는다. */
const partId = name => {
  if (/^Hair_(Back|Front|Sides)_Bob$/.test(name)) return 'H01';
  if (name === 'Hairpin_Poppy') return 'P00';
  if (/^Hair_H\d{2}$/.test(name)) return name.slice(5);
  if (/^[GPT]\d{2} /.test(name)) return name.slice(0, 3);
  if (/^(Brows_|Eyes_|Mouth_)/.test(name))
    return initialFaceNames.has(name) ? 'base' : 'expressions';
  assert.match(name, /^(FigureBase|bottom_|shoes_|top_)/);
  return '00';
};

/** 베이스 외에는 모프 동작이 있는 파츠만 자체 믹서를 쓰고 모두 실행 중 몸의 관절을 따라간다. */
const splitParts = async (bytes, base) => {
  const ids = new Set(
    base
      .getRoot()
      .listNodes()
      .filter(n => n.getMesh())
      .map(n => partId(n.getName())),
  );
  for (const id of ids) {
    const doc = await readModel(bytes);
    const root = doc.getRoot();
    const remove = new Set(root.listNodes().filter(n => n.getMesh() && partId(n.getName()) !== id));
    const animated = root
      .listAnimations()
      .some(clip =>
        clip
          .listChannels()
          .some(ch => ch.getTargetPath() === 'weights' && !remove.has(ch.getTargetNode())),
      );
    removeNodes(root, remove, id === 'base' ? 'base' : animated ? 'morph' : 'static');
    // 한 원본에서 나눈 피부와 표정은 UV를 유지하고 베이스의 피부 그림을 공유한다.
    if (id === '00' || id === 'expressions') {
      root
        .listMaterials()
        .find(m => m.getName() === 'Peach and honey')
        .setBaseColorTexture(null);
    }
    await doc.transform(prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }));
    for (const ext of root.listExtensionsUsed()) {
      if (ext.extensionName === 'EXT_texture_webp' && !root.listTextures().length) ext.dispose();
      if (ext.extensionName.startsWith('KHR_materials_') && !ext.listProperties().length)
        ext.dispose();
    }
    await writeModel(id, await io.writeBinary(doc));
  }
};

/** 표정과 헤어를 기본 모델에 맡기고 의상별로 달라지는 피부와 옷, 신발을 한 벌씩 내보낸다. */
export const packOutfit = async (doc, base) => {
  const root = doc.getRoot();
  const nodes = root.listNodes().filter(n => n.getMesh());
  const remove = new Set(nodes.filter(n => /^(Hair_|Hairpin_|Eyes_)/.test(n.getName())));
  removeNodes(root, remove, 'outfit');
  const body = nodes.find(n => n.getName() === 'FigureBase').getMesh();
  stripExpression(body, base.getRoot());
  // 피부 노출 범위와 UV는 옷마다 다르지만 같은 아틀라스는 베이스에서 한 번만 받는다.
  const skin = body.listPrimitives()[0].getMaterial();
  const shared = base
    .getRoot()
    .listMaterials()
    .find(m => m.getName() === skin.getName());
  assert.equal(skin.getName(), 'Peach and honey');
  // 구형 원본은 같은 이름으로 다른 피부 그림을 쓰기도 하므로 일치할 때만 뺀다.
  const image = Buffer.from(skin.getBaseColorTexture().getImage());
  if (image.equals(shared.getBaseColorTexture().getImage())) skin.setBaseColorTexture(null);
  await doc.transform(prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }));
  return io.writeBinary(doc);
};

// 표정과 의상은 서로 다른 믹서로 재생하므로 뼈의 키 시각과 값, 클립 길이까지 일치해야 한다.
/** 표정과 옷에만 적용되는 모프를 제외하고 두 모델이 공유할 자세 데이터를 수집한다. */
const pose = root => ({
  joints: root
    .listSkins()[0]
    .listJoints()
    .map(joint => [joint.getName(), joint.getWorldMatrix()]),
  clips: root.listAnimations().map(clip => ({
    name: clip.getName(),
    end: Math.max(...clip.listChannels().map(ch => ch.getSampler().getInput().getArray().at(-1))),
    tracks: clip
      .listChannels()
      .filter(ch => ch.getTargetPath() !== 'weights')
      .map(ch => [
        ch.getTargetNode().getName(),
        ch.getTargetPath(),
        ch.getSampler().getInterpolation(),
        ch.getSampler().getInput().getArray(),
        ch.getSampler().getOutput().getArray(),
      ]),
  })),
});

/** 배포용 기본 캐릭터와 같은 관절, 동작을 쓰는 의상만 내보냅니다. */
const build = async () => {
  const bytes = await readFile(new URL('wardrobe-set/base.glb', source));
  const base = await readModel(bytes);
  await splitParts(bytes, base);
  if (process.argv.includes('--parts-only')) return;
  const expectedPose = pose(base.getRoot());
  const zip = fileURLToPath(new URL('wardrobe-set/gallery-wardrobe.zip', source));
  for (const season of 'ABCD')
    for (const number of '1234') {
      const file = season + number + '.glb';
      const input = execFileSync('unzip', ['-p', zip, file], { maxBuffer: 8 * 1024 * 1024 });
      const doc = await readModel(input);
      assert.deepEqual(pose(doc.getRoot()), expectedPose, file + ' 관절 또는 동작 불일치');
      const output = await packOutfit(doc, base);
      const root = (await readModel(output)).getRoot();
      assert.equal(root.listMeshes().length, 4);
      assert.equal(root.listSkins()[0].listJoints().length, 58);
      assert.equal(root.listAnimations().length, 12);
      assert.deepEqual(
        pose(root).clips.map(({ name, end }) => [name, end]),
        expectedPose.clips.map(({ name, end }) => [name, end]),
        file + ' 동작 길이 불일치',
      );
      await writeModel(season + number, output);
    }
};
if (import.meta.main) await build();
