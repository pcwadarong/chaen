// @vitest-environment node
import { Document } from '@gltf-transform/core';
import { expect, it } from 'vitest';

import { batch, clips, reduce } from './pack.mjs';

it('눈 표정 두 개를 함께 쓰면 각 동작의 초기값과 프레임별 가중치가 모두 유지된다', () => {
  const doc = new Document();
  const node = doc.createNode('Eyes').setMesh(doc.createMesh());
  const sampler = doc
    .createAnimationSampler()
    .setInput(
      doc.createAccessor().setArray(Float32Array.from([1, 2, 3, 4, 5], frame => frame / 24)),
    )
    .setOutput(doc.createAccessor().setArray(Float32Array.of(0, 0.5, 0.25, 1, 1, 0, 1, 0, 1, 0)));
  const channel = doc
    .createAnimationChannel()
    .setTargetNode(node)
    .setTargetPath('weights')
    .setSampler(sampler);
  doc.createAnimation().addSampler(sampler).addChannel(channel);

  clips(doc, { walk: [1, 2], run: [3, 5] });

  expect(node.getMesh().getWeights()).toEqual([0, 0.5]);
  const [walk, run] = doc
    .getRoot()
    .listAnimations()
    .map(clip => clip.listSamplers()[0]);
  expect(walk.getOutput().getArray()).toEqual(Float32Array.of(0, 0.5, 0.25, 1));
  expect(run.getInput().getArray()).toEqual(Float32Array.of(0, 2 / 24));
  expect(run.getOutput().getArray()).toEqual(Float32Array.of(1, 0, 1, 0));
});

/** 마지막 정점을 실제로 참조하는 삼각형을 만들어 인덱스가 잘리는지 검사한다. */
const part = (doc, name, size) => {
  const positions = new Float32Array(size * 3);
  positions[3] = 1;
  positions[positions.length - 1] = 1;
  const primitive = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(positions))
    .setIndices(doc.createAccessor().setArray(Uint32Array.of(0, 1, size - 1)));
  return doc.createNode(name).setMesh(doc.createMesh().addPrimitive(primitive));
};

it.each([
  [30000, Uint16Array],
  [32768, Uint32Array],
  [40000, Uint32Array],
])(
  '정점 %i개인 두 파츠를 합치면 마지막 정점 인덱스를 예약값과 겹치지 않게 보존한다',
  (size, Indices) => {
    const doc = new Document();
    const first = part(doc, 'Hair_Back', size);
    part(doc, 'Hair_Front', size);
    batch(doc, /^Hair_/);
    const indices = first.getMesh().listPrimitives()[0].getIndices().getArray();
    expect(indices).toBeInstanceOf(Indices);
    expect(indices.at(-1)).toBe(2 * size - 1);
  },
);

it('정점 번호가 16비트 범위를 넘으면 경량화 뒤에도 원래 삼각형이 유지된다', () => {
  const doc = new Document();
  const size = 80000;
  const body = part(doc, 'FigureBase', size);
  const mesh = body.getMesh().listPrimitives()[0];
  mesh.setAttribute(
    'NORMAL',
    doc
      .createAccessor()
      .setType('VEC3')
      .setArray(new Float32Array(size * 3)),
  );
  mesh.setAttribute(
    'TEXCOORD_0',
    doc
      .createAccessor()
      .setType('VEC2')
      .setArray(new Float32Array(size * 2)),
  );
  reduce(body);
  expect(mesh.getIndices().getArray()).toEqual(Uint32Array.of(0, 1, size - 1));
});

it('같은 표정 두 개를 공유하는 파츠를 합치면 각 타깃의 변형이 제 순서로 이어진다', () => {
  const doc = new Document();
  const first = part(doc, 'Hair_Back', 3);
  const second = part(doc, 'Hair_Side', 3);
  for (const node of [first, second]) {
    const primitive = node.getMesh().listPrimitives()[0];
    for (const delta of [0.25, 0.5]) {
      const offset = doc.createAccessor().setType('VEC3').setArray(new Float32Array(9).fill(delta));
      primitive.addTarget(doc.createPrimitiveTarget().setAttribute('POSITION', offset));
    }
  }
  batch(doc, /^Hair_/);
  const targets = first.getMesh().listPrimitives()[0].listTargets();
  expect(targets[1].getAttribute('POSITION').getArray()).toEqual(new Float32Array(18).fill(0.5));
});
