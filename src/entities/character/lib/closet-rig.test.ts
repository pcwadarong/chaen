// @vitest-environment node
import { readFile } from 'node:fs/promises';

import type { SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { expect, it, onTestFinished, vi } from 'vitest';

import { createWardrobe } from '@/entities/character/lib/closet-rig';
import { defaultLook } from '@/entities/character/model/closet';

/** 실제 배포 GLB를 읽고 이미지 디코딩과 해제만 추적합니다. */
const setup = () => {
  class Bitmap {
    close = vi.fn();
  }
  const decode = vi.fn(async () => new Bitmap());
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('ImageBitmap', Bitmap);
  vi.stubGlobal('createImageBitmap', decode);
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async function (
    this: GLTFLoader,
    url,
  ) {
    const data = await readFile('public' + url);
    return this.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '');
  });
  const wardrobe = createWardrobe();
  onTestFinished(() => {
    wardrobe.dispose();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  return { wardrobe, decode };
};

it('여러 벌을 섞어도 피부는 한 번만 디코딩하고 옷을 벗어도 공용 피부를 유지해야 한다', async () => {
  const { wardrobe, decode } = setup();
  await wardrobe.apply({ ...defaultLook, top: 'D2', bottom: 'S03', shoe: 'A1' });
  const skins = wardrobe.scene.getObjectsByProperty('name', 'FigureBase') as SkinnedMesh[];
  expect(skins).toHaveLength(4);
  expect(new Set(skins.map(mesh => mesh.material)).size).toBe(1);
  // 몸과 기본 옷 4장, 단발 1장, 니트와 조끼 각 3장, 벌룬 팬츠 1장입니다.
  expect(decode).toHaveBeenCalledTimes(12);
  const skin = skins[0].material;
  const dispose = vi.fn();
  if (Array.isArray(skin)) throw new Error('피부 재질이 여러 개입니다.');
  skin.addEventListener('dispose', dispose);
  await wardrobe.apply(defaultLook);
  await wardrobe.apply({ ...defaultLook, hair: 'H17', head: 'T05' });
  expect(dispose).not.toHaveBeenCalled();
  wardrobe.dispose();
  await Promise.resolve();
  expect(dispose).toHaveBeenCalledOnce();
});

it('동작 키가 없는 곱슬머리와 곰 보닛은 미리보기에서 몸의 뼈를 따르고 머리는 모자에 맞게 접혀야 한다', async () => {
  const { wardrobe } = setup();
  await wardrobe.apply({ ...defaultLook, hair: 'H17', head: 'T05' });
  const skin = wardrobe.scene.getObjectByName('FigureBase') as SkinnedMesh;
  const hair = wardrobe.scene.getObjectByName('Hair_H17') as SkinnedMesh;
  expect(hair.skeleton.bones).toBe(skin.skeleton.bones);
  const tuck = hair.morphTargetDictionary!['T05 tuck'];
  expect(hair.morphTargetInfluences![tuck]).toBe(1);
  await wardrobe.apply({ ...defaultLook, hair: 'H17', head: 'none' });
  expect(hair.morphTargetInfluences![tuck]).toBe(0);
});
