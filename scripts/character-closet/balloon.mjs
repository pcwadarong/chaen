/**
 * Blender에서 S03의 형태나 가중치를 고친 뒤 node scripts/character-closet/balloon.mjs 로 다시 굽는다.
 * A1.glb의 메시 순서와 UV 경계를 보존해 기존 동작과 스킨 마스크를 그대로 쓸 수 있다.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { Matrix4 } from 'three';
import { closetModel } from '../../src/entities/character/model/closet.ts';

/** 양쪽 모델의 캐시 버전에 맞춰 같은 배포 경로에서 읽고 쓴다. */
const modelPath = id =>
  fileURLToPath(new URL('../../public' + closetModel(id).url, import.meta.url));
const source = fileURLToPath(
  new URL('../../assets-src/character/wardrobe-set/S03.blend', import.meta.url),
);

/** 블렌더 원본의 기준 형태와 편집한 형태를 glTF의 Y축 높이 좌표로 읽는다. */
const readSource = () => {
  const extract = `
import bpy, json
o = bpy.data.objects['S03 · Cocoa balloon trousers']
d = o.data
rest = d.shape_keys.key_blocks['A1 source'].data
sit = d.shape_keys.key_blocks['Sit - hip ease'].data
tint = d.materials[0].node_tree.nodes['Cocoa tint'].inputs[2].default_value
def gltf(v):
    return [v.x, v.z, -v.y]
vertices = [dict(
    rest=gltf(rest[v.index].co), position=gltf(v.co), normal=gltf(v.normal),
    sit=gltf(sit[v.index].co - v.co),
    weights=[(o.vertex_groups[g.group].name, g.weight) for g in v.groups if g.weight > 0],
) for v in d.vertices]
print('S03:' + json.dumps(dict(vertices=vertices, tint=list(tint))))
`;
  const stdout = execFileSync(
    process.env.BLENDER || 'blender',
    ['-b', source, '--python-exit-code', '1', '--python-expr', extract],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
  );
  return JSON.parse(stdout.split('S03:').at(-1).split('\n')[0]);
};

/** A1의 양자화 범위를 복원하고 UV 이음새에서 중복된 정점도 같은 원본 정점으로 찾아낸다. */
const tailor = (root, mesh) => {
  const { vertices, tint } = readSource();
  const primitive = mesh.listPrimitives()[0];
  const position = primitive.getAttribute('POSITION');
  const skin = root.listSkins()[0];
  const joints = skin.listJoints().map(n => n.getName());
  const hip = joints.indexOf('Hips');
  const scale = new Matrix4()
    .fromArray(skin.listJoints()[hip].getWorldMatrix())
    .multiply(new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(hip, [])))
    .elements[0];
  const original = Array.from({ length: position.getCount() }, (_, i) =>
    position.getElement(i, []),
  );
  const offset = [0, 1, 2].map(
    k => Math.min(...vertices.map(v => v.rest[k])) - scale * Math.min(...original.map(p => p[k])),
  );
  const seen = new Set();
  for (const [i, p] of original.entries()) {
    const [x, y, z] = p.map((v, k) => v * scale + offset[k]);
    let best = Infinity,
      match;
    for (const vertex of vertices) {
      const [a, b, c] = vertex.rest;
      const distance = (a - x) ** 2 + (b - y) ** 2 + (c - z) ** 2;
      if (distance < best) {
        best = distance;
        match = vertex;
      }
    }
    assert(best < 0.00005 ** 2, 'A1 기준 정점이 달라졌습니다.');
    seen.add(match);
    position.setElement(
      i,
      match.position.map((v, k) => (v - offset[k]) / scale),
    );
    primitive.getAttribute('NORMAL').setElement(i, match.normal);
    primitive
      .listTargets()[0]
      .getAttribute('POSITION')
      .setElement(
        i,
        match.sit.map(v => v / scale),
      );
    const weights = match.weights.sort((a, b) => b[1] - a[1]);
    assert(weights.length <= 4 && weights.every(([name]) => joints.includes(name)));
    while (weights.length < 4) weights.push(['Hips', 0]);
    const total = weights.reduce((sum, [, w]) => sum + w, 0);
    assert(Math.abs(total - 1) < 0.001);
    primitive.getAttribute('JOINTS_0').setElement(
      i,
      weights.map(([name]) => joints.indexOf(name)),
    );
    primitive.getAttribute('WEIGHTS_0').setElement(
      i,
      weights.map(([, w]) => w / total),
    );
  }
  assert.equal(seen.size, vertices.length);
  primitive.getMaterial().setBaseColorFactor(tint).setName('S03 Cocoa');
  mesh.setName('Bottom S03');
};

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});
const doc = await io.read(modelPath('A1'));
const root = doc.getRoot();
tailor(
  root,
  root.listMeshes().find(mesh => mesh.getName() === 'Bottom A1'),
);
// 하의 전용 파일에는 드러나는 다리와 바지만 남긴다.
for (const node of root.listNodes().filter(n => /^(top_|shoes_)/.test(n.getName()))) {
  for (const clip of root.listAnimations())
    for (const channel of clip.listChannels()) {
      if (channel.getTargetNode() !== node) continue;
      const sampler = channel.getSampler();
      channel.dispose();
      if (!clip.listChannels().some(c => c.getSampler() === sampler)) clip.removeSampler(sampler);
    }
  node.dispose();
}
await doc.transform(prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }));
assert.equal(root.listAnimations().length, 12);
assert.equal(root.listSkins()[0].listJoints().length, 58);
assert.deepEqual(
  root
    .listNodes()
    .filter(n => n.getMesh())
    .map(n => n.getName())
    .sort(),
  ['FigureBase', 'bottom_shorts'],
);
await io.write(modelPath('S03'), doc);
