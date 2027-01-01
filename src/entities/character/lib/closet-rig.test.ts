// @vitest-environment node
import { readFile } from 'node:fs/promises';

import { expect, it, onTestFinished, vi } from 'vitest';

import { createWardrobe } from '@/entities/character/lib/closet-rig';
import { defaultLook } from '@/entities/character/model/closet';

/** 실제 배포 GLB를 읽고 이미지 디코딩과 해제만 추적합니다. */
const setup = (beforeLoad?: (url: string) => Promise<void>) => {
  class Bitmap {
    close = vi.fn();
  }
  const decode = vi.fn(async () => new Bitmap());
  vi.stubGlobal('createImageBitmap', decode);
  vi.stubGlobal('fetch', async (url: string) => {
    await beforeLoad?.(url);
    return new Response(await readFile('public' + url));
  });
  const wardrobe = createWardrobe({
    pace: { walk: { stride: 0.9 }, jog: { stride: 1.12 }, run: { stride: 1.4 } },
    scale: 0.8,
  });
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
  const skins = wardrobe.models.flatMap(m => m.parts.filter(p => p.node.name === 'FigureBase'));
  expect(skins).toHaveLength(3);
  expect(new Set(skins.map(mesh => mesh.material)).size).toBe(1);
  // 공용 피부 1장, 단발 1장, 니트와 조끼 각 3장, 벌룬 팬츠 1장입니다.
  expect(decode).toHaveBeenCalledTimes(9);
  const skin = skins[0].material;
  const original = skin.image!;
  await wardrobe.apply(defaultLook);
  await wardrobe.apply({ ...defaultLook, hair: 'H17', head: 'T05' });
  expect(original.close).not.toHaveBeenCalled();
  wardrobe.dispose();
  await Promise.resolve();
  expect(original.close).toHaveBeenCalledOnce();
});

it('곰 보닛을 씌우면 곱슬머리가 모자에 맞게 접히고 벗기면 펴져야 한다', async () => {
  const { wardrobe } = setup();
  await wardrobe.apply({ ...defaultLook, hair: 'H17', head: 'T05' });
  const hair = wardrobe.models.flatMap(m => m.parts).find(p => p.node.name === 'Hair_H17')!;
  const tuck = hair.targets.findIndex(t => t.name === 'T05 tuck');
  expect(hair.weights[tuck]).toBe(1);
  await wardrobe.apply({ ...defaultLook, hair: 'H17', head: 'none' });
  expect(hair.weights[tuck]).toBe(0);
});

it('보닛 요청이 한 번 실패해도 머리와 옷을 먼저 입고 재시도로 보닛이 올 때만 머리를 접어야 한다', async () => {
  let attempts = 0;
  const { wardrobe } = setup(async url => {
    if (url.endsWith('/T05.glb') && ++attempts === 1) throw new Error('지연');
  });
  const changed = vi.fn();
  const look = { ...defaultLook, hair: 'H17', head: 'T05' } as const;
  await wardrobe.apply(look, changed);
  const hair = wardrobe.models.flatMap(m => m.parts).find(p => p.node.name === 'Hair_H17')!;
  const tuck = hair.targets.findIndex(t => t.name === 'T05 tuck');
  expect(hair.weights[tuck]).toBe(0);
  await vi.waitFor(() => expect(changed).toHaveBeenCalledOnce(), { timeout: 3000 });
  expect(attempts).toBe(2);
  expect(hair.weights[tuck]).toBe(1);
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

it('안경 요청과 재시도가 모두 실패해도 첫 D4 착장은 머리와 신발까지 갖춘 상태로 유지되어야 한다', async () => {
  let attempts = 0;
  const { wardrobe } = setup(async url => {
    if (url.endsWith('/G02.glb')) {
      attempts++;
      throw new Error('안경 응답 실패');
    }
  });
  const changed = vi.fn();
  await wardrobe.apply(
    {
      ...defaultLook,
      top: 'D4',
      bottom: 'D4',
      shoe: 'D4',
      hair: 'H15',
      head: 'none',
      glasses: 'G02',
    },
    changed,
  );
  await vi.waitFor(() => expect(attempts).toBe(2), { timeout: 3000 });
  expect(changed).not.toHaveBeenCalled();
  const visible = wardrobe.models.flatMap(model =>
    model.parts.filter(part => !part.hidden).map(part => part.node.name),
  );
  expect(visible).toEqual(
    expect.arrayContaining([
      'FigureBase',
      'Hair_H15',
      'top_linen',
      'bottom_shorts',
      'shoes_chestnut',
    ]),
  );
  expect(visible.some(name => name.startsWith('G02'))).toBe(false);
});

it('추가 표정과 기본 표정을 오가도 선택한 얼굴만 보이고 몸과 같은 피부 재질을 써야 한다', async () => {
  const { wardrobe, decode } = setup();
  const extra = { ...defaultLook, eyes: 'E01', brows: 'B02', mouth: 'M02' } as const;
  for (const look of [extra, defaultLook, extra]) {
    await wardrobe.apply(look);
    const visible = wardrobe.models.flatMap(model => model.parts.filter(part => !part.hidden));
    const face = visible.filter(part => /^(Eyes|Brows|Mouth)_/.test(part.node.name));
    expect(face.map(p => p.node.name).sort()).toEqual(
      look === extra
        ? ['Brows_B_Lift', 'Eyes_A_Round', 'Mouth_Quiet']
        : ['Brows_A_Round', 'Eyes_F1_Fox', 'Mouth_Laugh'],
    );
    const skin = visible.find(part => part.node.name === 'FigureBase')!;
    expect(face.every(part => part.material === skin.material)).toBe(true);
    expect(skin.material.image).toBeDefined();
  }
  expect(decode).toHaveBeenCalledTimes(5);
});
