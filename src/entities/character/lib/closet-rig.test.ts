// @vitest-environment node
import { readFile } from 'node:fs/promises';

import type { SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { expect, it, onTestFinished, vi } from 'vitest';

import { createWardrobe } from '@/entities/character/lib/closet-rig';
import { defaultLook } from '@/entities/character/model/closet';

/** 실제 배포 GLB를 읽고 이미지 디코딩과 해제만 추적합니다. */
const setup = (beforeLoad?: (url: string) => Promise<void>) => {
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
    await beforeLoad?.(url);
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

it('보닛 요청이 한 번 실패해도 머리와 옷을 먼저 입고 재시도로 보닛이 올 때만 머리를 접어야 한다', async () => {
  let attempts = 0;
  const { wardrobe } = setup(async url => {
    if (url.endsWith('/T05.glb') && ++attempts === 1) throw new Error('지연');
  });
  const changed = vi.fn();
  const look = { ...defaultLook, hair: 'H17', head: 'T05' } as const;
  await wardrobe.apply(look, changed);
  const hair = wardrobe.scene.getObjectByName('Hair_H17') as SkinnedMesh;
  const tuck = hair.morphTargetDictionary!['T05 tuck'];
  expect(hair.morphTargetInfluences![tuck]).toBe(0);
  await vi.waitFor(() => expect(changed).toHaveBeenCalledOnce(), { timeout: 3000 });
  expect(attempts).toBe(2);
  expect(hair.morphTargetInfluences![tuck]).toBe(1);
});

it('장식을 기다리는 사이 다른 옷으로 바꾸면 이전 장식은 새 착장에 붙지 않아야 한다', async () => {
  let release!: () => void;
  const waiting = new Promise<void>(resolve => {
    release = resolve;
  });
  const { wardrobe } = setup(async url => {
    if (url.endsWith('/T05.glb')) await waiting;
  });
  const changed = vi.fn();
  const look = { ...defaultLook, hair: 'H17', head: 'T05' } as const;
  await wardrobe.apply(look, changed);
  await wardrobe.apply({ ...look, head: 'none' });
  release();
  // 같은 장식을 다시 선택해 앞선 요청이 끝날 때까지 기다립니다.
  await wardrobe.apply(look);
  expect(changed).not.toHaveBeenCalled();
});
