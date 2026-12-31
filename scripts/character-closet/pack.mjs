/**
 * 저장소 루트에서 node scripts/character-closet/pack.mjs로 옷장 파일을 재생성한다.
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

const source = new URL('../../assets-src/character/', import.meta.url);
const partDirectory = new URL('../../public/models/closet/v3/', import.meta.url);
const hairDirectory = new URL('../v4/', partDirectory);
const destination = new URL('../../public/models/closet/v1/', import.meta.url);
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

/** 버린 메시의 모프 채널과 공유되지 않는 샘플러까지 제거해 원본 키 데이터가 파일에 남지 않게 한다. */
const removeNodes = (root, remove, animated) => {
  for (const clip of root.listAnimations()) {
    for (const channel of clip.listChannels()) {
      if (!animated || remove.has(channel.getTargetNode())) channel.dispose();
    }
    const used = new Set(clip.listChannels().map(channel => channel.getSampler()));
    for (const sampler of clip.listSamplers()) {
      if (!used.has(sampler)) sampler.dispose();
    }
    if (!animated) clip.dispose();
  }
  for (const node of remove) node.dispose();
};

/** 단발 세 조각과 기본 핀은 모델의 기존 이름을 유지하면서 옷장 ID로 묶는다. */
const partId = name => {
  if (/^Hair_(Back|Front|Sides)_Bob$/.test(name)) return 'H01';
  if (name === 'Hairpin_Poppy') return 'P00';
  if (/^Hair_H\d{2}$/.test(name)) return name.slice(5);
  if (/^[GPT]\d{2} /.test(name)) return name.slice(0, 3);
  assert.match(name, /^(FigureBase|Brows_|Eyes_|Mouth_|bottom_|shoes_|top_)/);
  return 'base';
};

/** 모프 동작이 있는 머리만 자체 믹서를 쓰고 나머지 파츠는 실행 중 몸의 관절을 따라간다. */
const splitParts = async (bytes, base) => {
  const ids = new Set(
    base
      .getRoot()
      .listNodes()
      .filter(n => n.getMesh())
      .map(n => partId(n.getName())),
  );
  await mkdir(hairDirectory, { recursive: true });
  for (const id of ids) {
    const doc = await readModel(bytes);
    const root = doc.getRoot();
    const remove = new Set(root.listNodes().filter(n => n.getMesh() && partId(n.getName()) !== id));
    const animated =
      id === 'base' ||
      root
        .listAnimations()
        .some(clip =>
          clip
            .listChannels()
            .some(ch => ch.getTargetPath() === 'weights' && !remove.has(ch.getTargetNode())),
        );
    removeNodes(root, remove, animated);
    await doc.transform(prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }));
    for (const ext of root.listExtensionsUsed()) {
      if (ext.extensionName === 'EXT_texture_webp' && !root.listTextures().length) ext.dispose();
      if (ext.extensionName.startsWith('KHR_materials_') && !ext.listProperties().length)
        ext.dispose();
    }
    const directory = id.startsWith('H') ? hairDirectory : partDirectory;
    await writeFile(new URL(id + '.glb', directory), await io.writeBinary(doc));
  }
};

/** 표정과 헤어를 기본 모델에 맡기고 의상별로 달라지는 피부와 옷, 신발을 한 벌씩 내보낸다. */
export const packOutfit = async (doc, base) => {
  const root = doc.getRoot();
  const nodes = root.listNodes().filter(n => n.getMesh());
  const remove = nodes.filter(n => /^(Hair_|Hairpin_|Eyes_)/.test(n.getName()));
  for (const clip of root.listAnimations()) {
    for (const channel of clip.listChannels()) {
      if (!remove.includes(channel.getTargetNode())) continue;
      const sampler = channel.getSampler();
      channel.dispose();
      if (!clip.listChannels().some(c => c.getSampler() === sampler)) clip.removeSampler(sampler);
    }
  }
  for (const node of remove) node.dispose();
  stripExpression(nodes.find(n => n.getName() === 'FigureBase').getMesh(), base.getRoot());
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
      const output = await packOutfit(await readModel(input), base);
      const root = (await readModel(output)).getRoot();
      assert.equal(root.listMeshes().length, 4);
      assert.equal(root.listSkins()[0].listJoints().length, 58);
      assert.equal(root.listAnimations().length, 12);
      assert.deepEqual(pose(root), expectedPose, file + ' 관절 또는 동작 불일치');
      await writeFile(new URL(file, destination), output);
    }
};
if (import.meta.main) await build();
