/**
 * 저장소 루트에서 Blender 5.3의 타임라인을 24fps로 내보낸다.
 * R=assets-src/character/motion
 * D=$(mktemp -d)
 * blender -b "$R/gallery-motion.blend" --python-exit-code 1 -P "$R/export.py" -- "$D"
 * node "$R/pack.mjs" "$D"
 *
 * 결과는 임시 폴더의 gallery-{A,B,C}.glb에 저장된다. 세 얼굴이 든 preview.html까지 만들 때는 build.py를 쓴다.
 * 각 의상과 얼굴은 Blender에서 교체한다. GLB는 각 조합에서 같은 재질을 쓰는 일부 파츠를 합친다.
 * Meshopt, WebP, KHR_mesh_quantization이 필요하다. 신발 바닥이 원점이고 정면은 +Z다.
 *
 * 원본 배율에서 walk와 run의 전진 속도는 각각 초당 0.393과 0.90이다. 이동은 장면에서 적용한다.
 * jump는 수직 이동을 포함한다. jump 뒤에 land를 이어 붙인다.
 * 낮은 좌판은 높이 0.226, 중심 Z -0.196에 맞춰 sit_down → sit 반복 → stand_up 순으로 재생한다.
 * 높은 좌판은 높이 0.347, 중심 Z -0.206에 맞춰 bench_down → bench_sit 반복 → bench_up 순으로 재생한다.
 * 캐릭터 키를 1.094에서 1.45로 맞추면 높은 좌판은 약 0.46이 된다.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, resample, meshopt } from '@gltf-transform/functions';
import {
  MeshoptSimplifier as simplifier,
  MeshoptEncoder as encoder,
  MeshoptDecoder as decoder,
} from 'meshoptimizer';
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

await Promise.all([simplifier.ready, encoder.ready, decoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': encoder, 'meshopt.decoder': decoder });

/** 원본 액션을 마커 단위로 나누고 정적 변환은 노드에 한 번만 기록한다. */
export const clips = (doc, ranges) => {
  const root = doc.getRoot(),
    [src] = root.listAnimations();
  const frames = Object.values(ranges).at(-1)[1];
  const anims = Object.entries(ranges).map(([key, [a, b]]) => [doc.createAnimation(key), a, b]);
  for (const ch of src.listChannels()) {
    const n = ch.getTargetNode(),
      path = ch.getTargetPath(),
      s = ch.getSampler(),
      out = s.getOutput(),
      data = out.getArray(),
      // weights는 한 프레임의 모프 타깃 수만큼 SCALAR 원소를 연속으로 기록한다.
      k = path === 'weights' ? out.getCount() / s.getInput().getCount() : out.getElementSize();
    assert.ok(Number.isInteger(k) && k > 0);
    const first = Array.from(data.slice(0, k));
    if (path === 'translation') n.setTranslation(first);
    if (path === 'rotation') n.setRotation(first);
    if (path === 'scale') n.setScale(first);
    if (path === 'weights') n.getMesh().setWeights(first);
    if (!data.some((x, i) => Math.abs(x - first[i % k]) > 1e-6)) continue;
    assert.equal(s.getInput().getCount(), frames);
    assert.equal(out.getCount(), path === 'weights' ? frames * k : frames);
    assert.ok(Math.abs(s.getInput().getArray()[0] - 1 / 24) < 1e-6);
    for (const [anim, a, b] of anims) {
      const slice = data.slice((a - 1) * k, b * k);
      const constant = slice.every((x, i) => Math.abs(x - slice[i % k]) < 1e-6);
      if (constant && slice.every((x, i) => Math.abs(x - first[i % k]) < 1e-6)) continue;
      const times = s
        .getInput()
        .clone()
        .setArray(
          constant
            ? new Float32Array([0, (b - a) / 24])
            : Float32Array.from({ length: b - a + 1 }, (_, i) => i / 24),
        );
      const values = out.clone().setArray(constant ? slice.slice(0, k * 2) : slice);
      const samp = doc.createAnimationSampler().setInput(times).setOutput(values);
      anim
        .addSampler(samp)
        .addChannel(
          doc.createAnimationChannel().setSampler(samp).setTargetNode(n).setTargetPath(path),
        );
    }
  }
  src.dispose();
};

/** glTF는 16비트 최댓값 65535를 예약하므로 이 번호부터 32비트 인덱스를 사용한다. */
const indexArray = indices =>
  indices.some(index => index >= 65535) ? Uint32Array.from(indices) : Uint16Array.from(indices);

/** 의상 경계와 표정의 위치를 고정하고 큰 표면 위주로 삼각형을 줄인다. */
export const reduce = n => {
  const name = n.getName(),
    p = n.getMesh().listPrimitives()[0],
    idx = p.getIndices();
  const ratio = {
    Hair_Back_Bob: 0.37,
    Hair_Front_Bob: 0.535,
    Hair_Sides_Bob: 0.53,
    Hairpin_Poppy: 0.42,
    shoes_chestnut: 0.53,
    socks_ivory: 0.84,
    top_tulip: 0.72,
    bottom_cuffed: 0.8,
    FigureBase: 0.86,
  }[name];
  if (!ratio) return;
  const pos = p.getAttribute('POSITION').getArray(),
    normal = p.getAttribute('NORMAL').getArray(),
    uv = p.getAttribute('TEXCOORD_0').getArray();
  const locks = new Uint8Array(pos.length / 3),
    attrs = new Float32Array(locks.length * 5);
  for (let i = 0; i < locks.length; i++) {
    const [x, y, z] = pos.subarray(3 * i, 3 * i + 3);
    if (name === 'FigureBase' && (y < 0.75 || z > -0.025)) locks[i] = 1;
    if (name === 'bottom_cuffed' && y > 0.18 && y < 0.36) locks[i] = 1;
    if (name === 'top_tulip' && (y > 0.613 || Math.abs(x) > 0.146)) locks[i] = 1;
    if (name === 'shoes_chestnut' && y < -0.013) locks[i] = 1;
    attrs.set(normal.subarray(i * 3, i * 3 + 3), 5 * i);
    attrs.set(uv.subarray(i * 2, i * 2 + 2), 5 * i + 3);
  }
  const [indices] = simplifier.simplifyWithAttributes(
    Uint32Array.from(idx.getArray()),
    pos,
    3,
    attrs,
    5,
    [0.017, 0.017, 0.017, 0.11, 0.11],
    locks,
    Math.floor((idx.getCount() / 3) * ratio) * 3,
    0.019,
    ['RegularizeLight'],
  );
  idx.setArray(indexArray(indices));
};

/** 재질이 같은 파츠만 합친다. 머리 올림 보정은 앞머리에 0을 채워 유지한다. */
export const batch = (doc, group) => {
  const nodes = doc
    .getRoot()
    .listNodes()
    .filter(n => group.test(n.getName()) && n.getMesh());
  nodes.sort((a, b) => Number(b.getName() === 'FigureBase') - Number(a.getName() === 'FigureBase'));
  const [base, ...others] = nodes,
    mesh = base.getMesh(),
    parts = nodes.map(n => n.getMesh().listPrimitives()[0]),
    [dst] = parts;
  assert.ok(nodes.every(n => n.getSkin() === base.getSkin()));
  assert.ok(parts.every(p => p.getMaterial() === dst.getMaterial()));
  let count = 0;
  const indices = [];
  for (const p of parts) {
    for (const i of p.getIndices().getArray()) indices.push(count + i);
    count += p.getAttribute('POSITION').getCount();
  }
  dst.getIndices().setArray(indexArray(indices));
  const sizes = parts.map(p => p.getAttribute('POSITION').getCount());
  const streams = parts.map(part => [part, ...part.listTargets()]);
  for (const [i, stream] of streams[0].entries()) {
    for (const key of stream.listSemantics()) {
      const attr = stream.getAttribute(key),
        size = attr.getElementSize(),
        buf = new (attr.getArray().constructor)(size * count);
      let offset = 0;
      for (const [j, part] of streams.entries()) {
        const a = part[i]?.getAttribute(key);
        if (a) buf.set(a.getArray(), offset);
        else assert.ok(stream !== dst);
        offset += sizes[j] * size;
      }
      attr.setArray(buf);
    }
  }
  mesh.setExtras({ ...mesh.getExtras(), parts: nodes.map(n => n.getName()) });
  for (const anim of doc.getRoot().listAnimations()) {
    for (const ch of anim.listChannels()) {
      if (!others.includes(ch.getTargetNode())) continue;
      const master = anim.listChannels().find(c => c.getTargetNode() === base);
      assert.deepEqual(
        ch.getSampler().getOutput().getArray(),
        master.getSampler().getOutput().getArray(),
      );
      anim.removeSampler(ch.getSampler());
      ch.dispose();
    }
  }
  for (const n of others) n.dispose();
};

/** 머티리얼의 원본 색을 유지하며 화면에서 작게 보이는 천 텍스처의 해상도만 줄인다. */
const pack = async (dir, label, ranges) => {
  const doc = await io.read(join(dir, label + '.glb')),
    root = doc.getRoot();
  const scene = root.listScenes()[0],
    rig = root.listNodes().find(n => n.getName() === 'FigureRig');
  for (const n of root.listNodes().filter(n => n.getSkin())) {
    if (n.getParentNode() === rig) {
      rig.removeChild(n);
      scene.addChild(n);
    }
    reduce(n);
  }
  clips(doc, ranges);
  batch(doc, /^(FigureBase|Brows_|Nose|Mouth_)/);
  batch(doc, /^Hair_/);
  batch(doc, /^(shoes_|socks_)/);
  doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const tex of root.listTextures()) {
    const name = tex.getName(),
      face = name === 'peach-honey';
    const data = await sharp(tex.getImage())
      .resize(face ? 1024 : 512)
      .webp({ quality: face ? 98 : 93, effort: 5, smartSubsample: true })
      .toBuffer();
    tex.setImage(data).setMimeType('image/webp');
  }
  await doc.transform(
    prune({ keepLeaves: true }),
    resample({ tolerance: 1e-5 }),
    dedup(),
    meshopt({
      encoder,
      level: 'medium',
      quantizationVolume: 'scene',
      quantizePosition: 16,
      quantizeNormal: 12,
      quantizeWeight: 16,
      quantizeTexcoord: 16,
    }),
  );
  const file = join(dir, 'gallery-' + label + '.glb');
  await io.write(file, doc);
  const check = (await io.read(file)).getRoot();
  assert.deepEqual(
    check.listAnimations().map(a => a.getName()),
    Object.keys(ranges),
  );
  assert.equal(check.listSkins().length, 1);
  assert.equal(check.listSkins()[0].listJoints().length, 58);
  assert.equal(check.listMeshes().length, 7);
};
if (import.meta.main) {
  const dir = process.argv[2];
  const ranges = JSON.parse(readFileSync(join(dir, 'ranges.json')));
  for (const key of process.argv[3] || 'ABC') await pack(dir, key, ranges);
}
