// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { packOutfit, readModel } from './pack.mjs';

const baseModel = new URL('../../public/models/closet/v2/base.glb', import.meta.url);

it('새 헤어는 기존 리그와 염색 재질을 공유하고 모자 다섯 종류에 맞춰 변형할 수 있어야 한다', async () => {
  const doc = await readModel(await readFile(baseModel));
  const nodes = doc.getRoot().listNodes();
  const reference = nodes.find(node => node.getName() === 'Hair_H06');
  const material = reference.getMesh().listPrimitives()[0].getMaterial();
  const hats = ['T01 tuck', 'T02 tuck', 'T03 tuck', 'T05 tuck', 'T06 tuck'];
  for (const id of ['H11', 'H12', 'H13', 'H14', 'H15']) {
    const hair = nodes.find(node => node.getName() === 'Hair_' + id);
    expect(hair, id).toBeDefined();
    expect(hair.getSkin(), id).toBe(reference.getSkin());
    const mesh = hair.getMesh();
    const primitives = mesh.listPrimitives();
    expect(primitives, id).toHaveLength(1);
    const [part] = primitives;
    expect(part.getMaterial(), id).toBe(material);
    expect(part.getIndices().getCount() / 3, id).toBeLessThanOrEqual(8500);
    const names = mesh.getExtras().targetNames;
    expect(names, id).toEqual(expect.arrayContaining(hats));
    expect(part.listTargets(), id).toHaveLength(names.length);
  }
});

it('핀과 리본은 모든 재질에 새 헤어별 위치 보정이 들어 있어야 한다', async () => {
  const doc = await readModel(await readFile(baseModel));
  const nodes = doc.getRoot().listNodes();
  const fits = ['H11 fit', 'H12 fit', 'H13 fit', 'H14 fit', 'H15 fit'];
  for (const name of ['Hairpin_Poppy', 'P01 Cherries', 'P02 Leaves • Pearl', 'T04 Velvet bow']) {
    const mesh = nodes.find(node => node.getName() === name).getMesh();
    const names = mesh.getExtras().targetNames;
    expect(names, name).toEqual(expect.arrayContaining(fits));
    for (const part of mesh.listPrimitives()) {
      for (const fit of fits) {
        const target = part.listTargets()[names.indexOf(fit)];
        expect(target.getAttribute('POSITION').getCount(), name).toBe(
          part.getAttribute('POSITION').getCount(),
        );
      }
    }
  }
});

/** 테스트 기준이 되는 원본은 표정과 옷이 한 몸에 합쳐진 첫 번째 캐릭터다. */
it('착장을 분리하면 몸과 코, 의상, 동작은 유지되고 따로 끼우는 입과 눈썹은 몸에서 빠진다', async () => {
  const base = await readModel(await readFile(baseModel));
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
    const path = id === 'base' ? baseModel : new URL('../v1/' + id + '.glb', baseModel);
    const doc = await readModel(await readFile(path));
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
