// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { packOutfit, readModel } from './pack.mjs';

/** 테스트 기준이 되는 원본은 표정과 옷이 한 몸에 합쳐진 첫 번째 캐릭터다. */
it('착장을 분리하면 몸과 코, 의상, 동작은 유지되고 따로 끼우는 입과 눈썹은 몸에서 빠진다', async () => {
  const base = await readModel(
    await readFile(new URL('../../public/models/closet/v1/base.glb', import.meta.url)),
  );
  const source = await readModel(
    await readFile(new URL('../../assets-src/character/motion/gallery-A.glb', import.meta.url)),
  );
  const before = source.getRoot();
  const skin = before
    .listSkins()[0]
    .listJoints()
    .map(n => n.getName());
  const animation = before.listAnimations().map(a => a.getName());
  const result = (await readModel(await packOutfit(source, base))).getRoot();
  expect(
    result
      .listSkins()[0]
      .listJoints()
      .map(n => n.getName()),
  ).toEqual(skin);
  expect(result.listAnimations().map(a => a.getName())).toEqual(animation);
  expect(
    result
      .listNodes()
      .filter(n => n.getMesh())
      .map(n => n.getName())
      .sort(),
  ).toEqual(['FigureBase', 'bottom_cuffed', 'shoes_chestnut', 'top_tulip']);
  const body = result.listMeshes().find(m => m.getName() === 'FigureBase');
  expect(body.getExtras().parts).toEqual(['FigureBase', 'Nose']);
  expect(body.listPrimitives()[0].getIndices().getCount()).toEqual(
    base
      .getRoot()
      .listMeshes()
      .find(m => m.getName() === 'FigureBase')
      .listPrimitives()[0]
      .getIndices()
      .getCount(),
  );
});

it('상의와 하의의 피부를 나눌 때 모든 착장의 삼각형은 한쪽에만 속한다', async () => {
  const outfits = [
    'base',
    ...Array.from('ABCD', season => [1, 2, 3, 4].map(n => season + n)).flat(),
  ];
  for (const id of outfits) {
    const doc = await readModel(
      await readFile(new URL('../../public/models/closet/v1/' + id + '.glb', import.meta.url)),
    );
    const skin = doc
      .getRoot()
      .listNodes()
      .find(n => n.getName() === 'FigureBase');
    const leg = skin
      .getSkin()
      .listJoints()
      .map(bone => /^(Thigh|Knee|Shin|Foot|Toe)/.test(bone.getName()));
    const mesh = skin.getMesh().listPrimitives()[0];
    const joints = mesh.getAttribute('JOINTS_0');
    const lower = Array.from(
      { length: joints.getCount() },
      (_, i) => leg[joints.getElement(i, [])[0]],
    );
    const indices = mesh.getIndices().getArray();
    const mixed = indices.some((vertex, i) => lower[vertex] !== lower[indices[i - (i % 3)]]);
    expect(mixed, id).toBe(false);
  }
});
