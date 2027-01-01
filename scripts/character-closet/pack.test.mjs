// @vitest-environment node
import { access, readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
  closetModel,
  closetThumbnail,
  initialFaceNames,
  parts,
} from '../../src/entities/character/model/closet.ts';
import { packOutfit, readModel } from './pack.mjs';

const sourceModel = new URL('../../assets-src/character/wardrobe-set/base.glb', import.meta.url);
/** 실제 마을이 미리 받는 버전의 파일을 검증합니다. */
const modelFile = id => new URL('../../public' + closetModel(id).url, import.meta.url);
const baseModel = modelFile('base');

const hairIds = ['H11', 'H12', 'H13', 'H14', 'H15', 'H16', 'H17', 'H18', 'H19'];

it('옷장에서 고를 수 있는 파츠마다 해당 캐시 경로에 선택 이미지가 있어야 한다', async () => {
  for (const [slot, choices] of Object.entries(parts)) {
    for (const id of choices) {
      if (id === 'none') continue;
      const file = new URL('../../public' + closetThumbnail(slot, id), import.meta.url);
      await access(file);
    }
  }
});

it('새 헤어는 기존 리그와 염색 재질을 공유하고 모자 다섯 종류에 맞춰 변형할 수 있어야 한다', async () => {
  const doc = await readModel(await readFile(sourceModel));
  const nodes = doc.getRoot().listNodes();
  const reference = nodes.find(node => node.getName() === 'Hair_H06');
  const material = reference.getMesh().listPrimitives()[0].getMaterial();
  const hats = ['T01 tuck', 'T02 tuck', 'T03 tuck', 'T05 tuck', 'T06 tuck'];
  for (const id of hairIds) {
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
  const doc = await readModel(await readFile(sourceModel));
  const nodes = doc.getRoot().listNodes();
  const fits = hairIds.map(id => id + ' fit');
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
  const base = await readModel(await readFile(sourceModel));
  const source = await readModel(
    await readFile(new URL('../../assets-src/character/motion/gallery-A.glb', import.meta.url)),
  );
  const before = source.getRoot();
  const skin = before
    .listSkins()[0]
    .listJoints()
    .map(n => n.getName());
  const animation = before.listAnimations().map(a => a.getName());
  const originalSkin = before
    .listMaterials()
    .find(material => material.getName() === 'Peach and honey')
    .getBaseColorTexture()
    .getImage();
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
  // 이 구형 원본은 현행 베이스와 이름만 같은 별도 피부 그림을 쓴다.
  const image = body.listPrimitives()[0].getMaterial().getBaseColorTexture().getImage();
  expect(Buffer.from(image).equals(originalSkin)).toBe(true);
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
  const outfits = ['00', ...Array.from('ABCD', season => [1, 2, 3, 4].map(n => season + n)).flat()];
  for (const id of outfits) {
    const path = modelFile(id);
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

/** 표정을 분리해도 베이스에 모든 뼈의 이동과 회전 채널이 남는지 비교한다. */
const bones = clip =>
  clip
    .listChannels()
    .filter(ch => ch.getTargetPath() !== 'weights')
    .map(ch => [ch.getTargetNode().getName(), ch.getTargetPath()]);

it('파츠를 분리하면 필요한 메시와 재질만 남고 관절, 변형, 동작과 UV가 유지된다', async () => {
  const source = (await readModel(await readFile(sourceModel))).getRoot();
  const [rig] = source.listSkins();
  const remaining = new Map(
    source
      .listNodes()
      .filter(n => n.getMesh())
      .map(n => [n.getName(), n]),
  );
  const ids = ['base', '00', 'expressions'];
  for (const [type, start, end] of [
    ['H', 1, 19],
    ['G', 1, 5],
    ['P', 0, 2],
    ['T', 1, 6],
  ]) {
    for (let i = start; i <= end; i++) ids.push(type + String(i).padStart(2, '0'));
  }
  for (const id of ids) {
    const file = modelFile(id);
    const root = (await readModel(await readFile(file))).getRoot();
    const [skin] = root.listSkins();
    expect(
      skin.listJoints().map(j => j.getName()),
      id,
    ).toEqual(rig.listJoints().map(j => j.getName()));
    expect(skin.getInverseBindMatrices().getArray(), id).toEqual(
      rig.getInverseBindMatrices().getArray(),
    );
    const nodes = root.listNodes().filter(n => n.getMesh());
    const animated = ['base', '00', 'expressions', 'H01', 'H04'].includes(id);
    const names = new Set(nodes.map(n => n.getName()));
    for (const clip of root.listAnimations()) {
      const original = source.listAnimations().find(a => a.getName() === clip.getName());
      if (id === 'base') expect(bones(clip), clip.getName()).toEqual(bones(original));
      const weights = original
        .listChannels()
        .filter(ch => ch.getTargetPath() === 'weights' && names.has(ch.getTargetNode().getName()));
      expect(
        clip
          .listChannels()
          .filter(ch => ch.getTargetPath() === 'weights')
          .map(ch => ch.getTargetNode().getName()),
        id,
      ).toEqual(weights.map(ch => ch.getTargetNode().getName()));
    }
    expect(
      root.listAnimations().map(a => a.getName()),
      id,
    ).toEqual(animated ? source.listAnimations().map(a => a.getName()) : []);
    if (id === 'base') {
      expect(names).toEqual(initialFaceNames);
      expect(root.listTextures()).toHaveLength(1);
    } else if (id === 'expressions') expect(root.listTextures()).toHaveLength(0);
    else if (id === '00') expect(nodes).toHaveLength(4);
    else expect(nodes, id).toHaveLength(id === 'H01' ? 3 : 1);
    for (const node of nodes) {
      const name = node.getName();
      if (id === 'base' || id === 'expressions') expect(name).toMatch(/^(Brows_|Eyes_|Mouth_)/);
      else if (id === '00') expect(name).toMatch(/^(FigureBase|bottom_|shoes_|top_)/);
      else if (id === 'H01') expect(name).toMatch(/^Hair_(Back|Front|Sides)_Bob$/);
      else if (id === 'P00') expect(name).toBe('Hairpin_Poppy');
      else if (id.startsWith('H')) expect(name).toBe('Hair_' + id);
      else expect(name.startsWith(id + ' '), name).toBe(true);
      expect(node.getSkin(), name).toBe(skin);
      const original = remaining.get(name).getMesh();
      const mesh = node.getMesh();
      expect(mesh.getExtras(), name).toEqual(original.getExtras());
      expect(mesh.listPrimitives(), name).toHaveLength(original.listPrimitives().length);
      for (const [index, part] of mesh.listPrimitives().entries()) {
        const before = original.listPrimitives()[index];
        expect(part.listTargets(), name).toHaveLength(before.listTargets().length);
        expect(part.getMaterial().getName(), name).toBe(before.getMaterial().getName());
        if (before.getAttribute('TEXCOORD_0')) {
          const uv = part.getAttribute('TEXCOORD_0').getArray();
          const sourceUV = before.getAttribute('TEXCOORD_0').getArray();
          expect(uv.length, name).toBe(sourceUV.length);
          const mismatch = uv.findIndex((value, i) => value !== sourceUV[i]);
          expect(mismatch, name).toBe(-1);
        }
      }
      remaining.delete(name);
    }
    for (const texture of root.listTextures()) {
      expect(texture.getMimeType(), id).toBe('image/webp');
      expect(
        texture.listParents().some(parent => parent !== root),
        id,
      ).toBe(true);
    }
  }
  expect([...remaining.keys()]).toEqual([]);
});

/** 모프를 쓰지 않는 구간에도 믹서는 베이스와 같은 길이로 클립을 전환해야 한다. */
const duration = clip =>
  Math.max(...clip.listChannels().map(ch => ch.getSampler().getInput().getArray().at(-1)));

it('의상과 추가 표정, 움직이는 머리는 공용 피부 그림과 뼈 동작을 덜어내도 모든 클립 길이가 같아야 한다', async () => {
  const base = (await readModel(await readFile(baseModel))).getRoot();
  const skinImage = base
    .listMaterials()
    .find(m => m.getName() === 'Peach and honey')
    .getBaseColorTexture()
    .getImage();
  const durations = base.listAnimations().map(clip => [clip.getName(), duration(clip)]);
  const outfits = [...new Set([...parts.top, ...parts.bottom])];
  for (const id of [...outfits, 'expressions', 'H01', 'H04']) {
    const root = (await readModel(await readFile(modelFile(id)))).getRoot();
    if (outfits.includes(id)) {
      const skin = root
        .listNodes()
        .find(n => n.getName() === 'FigureBase')
        .getMesh()
        .listPrimitives()[0];
      expect(skin.getAttribute('TEXCOORD_0'), id).toBeTruthy();
      expect(skin.getMaterial().getName(), id).toBe('Peach and honey');
      expect(skin.getMaterial().getBaseColorTexture(), id).toBeNull();
      expect(
        root.listTextures().some(texture => Buffer.from(texture.getImage()).equals(skinImage)),
        id,
      ).toBe(false);
    }
    expect(
      root.listAnimations().map(clip => [clip.getName(), duration(clip)]),
      id,
    ).toEqual(durations);
    for (const clip of root.listAnimations()) {
      if (clip.getName() === 'idle' && outfits.includes(id) && id !== '00') continue;
      const channels = clip.listChannels();
      const morphs = channels.filter(ch => ch.getTargetPath() === 'weights');
      expect(channels.length, id + ' ' + clip.getName()).toBe(morphs.length || 1);
    }
  }
});
