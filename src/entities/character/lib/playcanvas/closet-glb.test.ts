// @vitest-environment node
import { readFile } from 'node:fs/promises';

import { afterEach, expect, it, vi } from 'vitest';

import { parseClosetGlb } from '@/entities/character/lib/playcanvas/closet-glb';
import { closetModel, parts as choices } from '@/entities/character/model/closet';

/** 배포하는 의상 파일을 그대로 읽고 브라우저의 WebP 디코더만 대체합니다. */
const readModel = async (id: string) => {
  const { url, kind } = closetModel(id);
  const bytes = await readFile('public' + url);
  return parseClosetGlb(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    kind,
  );
};

afterEach(() => vi.unstubAllGlobals());

it('옷장에서 고를 수 있는 모든 부위는 정점과 관절이 유효한 상태로 복원되어야 한다', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({ close: vi.fn() }));
  const ids = new Set([
    'base',
    'expressions',
    ...choices.top,
    ...choices.bottom,
    ...choices.shoe,
    ...choices.hair,
    ...choices.head,
    ...choices.glasses,
  ]);
  ids.delete('none');
  const base = await readModel('base');
  const bones = base.parts[0].skin.bones.map(bone => bone.name);
  for (const id of ids) {
    const { parts } = await readModel(id);
    expect(parts.length, id).toBeGreaterThan(0);
    for (const part of parts) {
      if (part.node.name === 'shoes_chestnut')
        expect(
          part.skin.bones.map(bone => bone.name),
          id,
        ).toEqual(bones);
      const count = part.positions.length / 3;
      expect(
        part.indices.every(index => index < count),
        id,
      ).toBe(true);
      expect(
        part.joints.every(joint => joint < part.skin.bones.length),
        id,
      ).toBe(true);
      expect(part.blendWeights, id).toHaveLength(count * 4);
      expect(
        part.targets.every(target => target.positions.length === count * 3),
        id,
      ).toBe(true);
    }
  }
});

it('기본 착장은 양자화된 피부와 눈을 같은 뼈대에 연결하고 눈 깜빡임을 유지해야 한다', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({ close: vi.fn() }));
  const { root, parts, animations } = await readModel('base');
  const outfit = await readModel('00');
  const skin = outfit.parts.find(part => part.node.name === 'FigureBase')!;
  const eyes = parts.find(part => part.node.name === 'Eyes_E_Doe')!;
  expect(eyes.skin.bones).toContain(root.findByName('ThighL'));
  expect(skin.skin.bones.map(bone => bone.name)).toEqual(eyes.skin.bones.map(bone => bone.name));
  expect(skin.material.image).toBeUndefined();
  expect(parts.every(part => part.material === eyes.material)).toBe(true);
  expect(eyes.material.image).toBeDefined();
  expect(eyes.targets[0].name).toBe('Blink');
  const idle = animations.find(clip => clip.name === 'idle')!;
  expect(idle.tracks.some(track => track.node === eyes.node && track.path === 'weights')).toBe(
    true,
  );
  const jump = animations.find(clip => clip.name === 'jump')!;
  expect(jump.duration).toBeCloseTo(0.75);
  expect(
    jump.tracks.some(track => track.node.name === 'root' && track.path === 'translation'),
  ).toBe(false);
});

it('여러 재질로 된 체리 머리핀은 모든 부분이 헤어 맞춤 변형을 가져야 한다', async () => {
  const { parts } = await readModel('P01');
  expect(parts.length).toBeGreaterThan(1);
  for (const part of parts) {
    const fit = part.targets.find(target => target.name === 'H15 fit')!;
    expect(fit.positions.length).toEqual(part.positions.length);
    expect(fit.positions.some(value => value !== 0)).toBe(true);
  }
});

it('옷감 디코딩이 실패하면 같은 파일에서 성공한 이미지도 닫고 공용 피부는 다시 읽지 않아야 한다', async () => {
  const close = vi.fn();
  const decode = vi.fn(async () => ({ close })).mockRejectedValueOnce(new Error('이미지 실패'));
  vi.stubGlobal('createImageBitmap', decode);
  await expect(readModel('D4')).rejects.toThrow('이미지 실패');
  expect(decode).toHaveBeenCalledTimes(3);
  expect(close).toHaveBeenCalledTimes(2);
});

it('몸체와 뼈를 공유하는 의상은 원래 동작 길이를 유지하며 옷감 변형 키만 읽어야 한다', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({ close: vi.fn() }));
  const { animations } = await readModel('D4');
  const { animations: base } = await readModel('base');
  for (const clip of animations) {
    expect(clip.duration, clip.name).toBeCloseTo(base.find(a => a.name === clip.name)!.duration);
    expect(
      clip.tracks.every(t => t.path === 'weights'),
      clip.name,
    ).toBe(true);
  }
  expect(animations.find(a => a.name === 'bench_down')!.tracks.length).toBeGreaterThan(0);
});
