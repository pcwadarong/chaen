// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

import {
  closetModel,
  closetModels,
  closetThumbnail,
  defaultLook,
  parts,
  randomLook,
  readLook,
  saveLook,
  skinColors,
  wornBottom,
} from '@/entities/character/model/closet';

it('일부 값이 알 수 없는 파츠이면 해당 부분만 기본값을 사용한다', () => {
  const value = JSON.stringify({
    hair: 'H03',
    outfit: '../a',
    eyes: 'B01',
    head: 'T05',
    glasses: 'G03',
    mouth: null,
  });
  expect(readLook({ getItem: () => value })).toEqual({
    ...defaultLook,
    hair: 'H03',
    head: 'T05',
    glasses: 'G03',
  });
});

it.each(parts.hair)(
  '%s 헤어와 함께 저장한 머리색, 옷, 얼굴, 장식은 다시 읽어도 같은 조합이다',
  hair => {
    const data = new Map<string, string>();
    const look = {
      ...defaultLook,
      eyes: 'E06',
      top: 'D2',
      bottom: 'B3',
      head: 'P01',
      hair,
      hairColor: 'honey',
    } as const;
    expect(
      saveLook(look, {
        setItem: (k, v) => {
          data.set(k, v);
        },
      }),
    ).toBe(true);
    expect(readLook({ getItem: k => data.get(k) ?? null })).toEqual(look);
  },
);

it('저장소 접근이 막히거나 값이 깨져도 기본 모습으로 열고 저장 실패를 알린다', () => {
  expect(readLook({ getItem: () => '{' })).toEqual(defaultLook);
  expect(
    readLook({
      getItem: () => {
        throw Error();
      },
    }),
  ).toEqual(defaultLook);
  expect(
    saveLook(defaultLook, {
      setItem: () => {
        throw Error();
      },
    }),
  ).toBe(false);
});

it('랜덤 조합은 각 부위에서 사용할 수 있는 파츠를 하나씩 고른다', () => {
  const look = randomLook();
  for (const slot of Object.keys(parts) as (keyof typeof parts)[])
    expect(parts[slot]).toContain(look[slot]);
});

it('기존 한 벌 저장값은 같은 상하의로 복원하고 새 파츠가 있으면 우선한다', () => {
  const read = (outfit: string, top?: string) =>
    readLook({ getItem: () => JSON.stringify({ outfit, top }) });
  expect(read('A3')).toMatchObject({ top: 'A3', bottom: 'A3' });
  expect(read('B1')).toMatchObject({ top: 'B1', bottom: '00' });
  expect(read('A3', 'D4')).toMatchObject({ top: 'D4', bottom: 'A3' });
});

it('의상 목록마다 파츠가 한 번씩만 나오고 겨울 청바지를 합쳐도 상의와 신발은 모두 남는다', () => {
  for (const ids of [parts.top, parts.bottom, parts.shoe])
    expect(new Set<string>(ids).size).toBe(ids.length);
  expect(new Set<string>(parts.top)).toEqual(new Set<string>(parts.shoe));
  expect(parts.top).toContain('D2');
  expect(parts.bottom).toContain('00');
  expect(parts.bottom).not.toContain('D2');
  expect(parts.bottom).toContain('S03');
});

it('겨울 청바지를 저장한 조합은 공용 청바지로 복원하고 당시 착용했던 신발을 유지한다', () => {
  const read = (data: object) => readLook({ getItem: () => JSON.stringify(data) });
  expect(read({ outfit: 'D2' })).toMatchObject({ top: 'D2', bottom: '00', shoe: 'D2' });
  expect(read({ top: 'A1', bottom: 'D2' })).toMatchObject({ top: 'A1', bottom: '00', shoe: 'D2' });
  expect(read({ top: 'D2', bottom: 'D2', shoe: 'A3' })).toMatchObject({
    top: 'D2',
    bottom: '00',
    shoe: 'A3',
  });
  expect(read({ top: 'B1', bottom: 'D2' })).toMatchObject({ bottom: '00', shoe: 'B1' });
  expect(read({ outfit: 'D2', bottom: 'A4' })).toMatchObject({ bottom: 'A4', shoe: 'A4' });
});

it('일체형을 입은 동안에는 하의를 가리고 상의를 바꾸면 고른 하의를 다시 입는다', () => {
  for (const top of ['B1', 'C3', 'D3'] as const) {
    const look = { ...defaultLook, top, bottom: 'B3' } as const;
    expect(wornBottom(look)).toBe(top);
    expect(wornBottom({ ...look, top: 'A1' })).toBe('B3');
    expect(parts.bottom).not.toContain(top);
  }
});

it('신발을 따로 저장하기 전 조합은 화면에 입은 하의 또는 일체형 신발로 복원한다', () => {
  const read = (data: object) => readLook({ getItem: () => JSON.stringify(data) });
  expect(read({ outfit: 'A4' }).shoe).toBe('A4');
  expect(read({ top: 'A1', bottom: 'B4' }).shoe).toBe('B4');
  expect(read({ top: 'C3', bottom: 'B4' }).shoe).toBe('C3');
  expect(read({ top: 'C3', bottom: 'B4', shoe: 'D1' }).shoe).toBe('D1');
});

it('공용 벌룬 팬츠는 하의에만 저장되고 신발이 빠져 있어도 바지를 신지 않는다', () => {
  const look = readLook({ getItem: () => JSON.stringify({ bottom: 'S03', top: 'A1' }) });
  expect(wornBottom(look)).toBe('S03');
  expect(look.shoe).toBe(defaultLook.shoe);
  expect(parts.top).not.toContain('S03');
  expect(parts.shoe).not.toContain('S03');
});

it('헤어와 장식은 비슷한 모양끼리 이어지고 기존에 고른 파츠 ID는 순서와 무관하게 유지된다', () => {
  const saved = { hair: 'H03', head: 'T04', glasses: 'G01' };
  expect(readLook({ getItem: () => JSON.stringify(saved) })).toMatchObject(saved);
  expect(parts.hair.slice(0, 5)).toEqual(['H02', 'H05', 'H06', 'H15', 'H07']);
  expect(parts.hair.indexOf('H10')).toBe(parts.hair.indexOf('H08') + 1);
  expect(parts.hair.slice(9, 14)).toEqual(['H16', 'H19', 'H04', 'H17', 'H14']);
  expect(parts.hair.slice(-5)).toEqual(['H13', 'H11', 'H18', 'H12', 'H03']);
  expect(parts.head.slice(0, 5)).toEqual(['none', 'P00', 'P01', 'P02', 'T04']);
  expect(parts.glasses).toEqual(['none', 'G02', 'G03', 'G04', 'G05', 'G01']);
});

it('머리와 눈 색상은 독립적으로 저장하고 없는 색상만 원래 색으로 복원한다', () => {
  const look = { ...defaultLook, hairColor: 'honey', eyeColor: 'green' } as const;
  let value = '';
  saveLook(look, {
    setItem: (_, json) => {
      value = json;
    },
  });
  expect(readLook({ getItem: () => value })).toEqual(look);
  expect(readLook({ getItem: () => JSON.stringify({ ...look, eyeColor: 'constructor' }) })).toEqual(
    { ...look, eyeColor: 'natural' },
  );
  expect(readLook({ getItem: () => '{"hair":"H05"}' })).toMatchObject({
    hair: 'H05',
    hairColor: 'natural',
    eyeColor: 'natural',
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** 처음 고른 모습을 모듈이 기억하므로 방문마다 모듈을 새로 읽습니다. */
const visit = async (localStorage: Pick<Storage, 'getItem' | 'setItem'>) => {
  vi.resetModules();
  vi.stubGlobal('window', { localStorage });
  return (await import('@/entities/character/model/closet')).openLook;
};

it('저장한 모습이 없으면 무작위로 골라 저장하고 다음 방문에도 같은 모습으로 연다', async () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  const first = (await visit(storage))();
  expect(first).toMatchObject({ hairColor: 'honey', eyeColor: 'natural' });
  vi.spyOn(Math, 'random').mockReturnValue(0);
  expect((await visit(storage))()).toEqual(first);
});

it.each([
  [0, 'H01', 'P00', 'none', '00'],
  [0.5, 'H15', 'none', 'G02', 'D4'],
  [0.99, 'H13', 'T01', 'none', 'D1'],
] as const)(
  '첫 방문 추첨값이 %s이면 헤어 %s와 어울리는 장식과 옷만 한 번 골라야 한다',
  async (value, hair, head, glasses, set) => {
    const openLook = await visit({ getItem: () => null, setItem: vi.fn() });
    vi.spyOn(Math, 'random').mockReturnValue(value);
    const look = openLook();
    expect(look).toMatchObject({
      hair,
      head,
      glasses,
      top: set,
      bottom: set,
      shoe: set,
      skinColor: 'peach',
    });
    expect(closetModels(look)).toHaveLength(4);
    expect(openLook()).toEqual(look);
  },
);

it('꾸미기의 무작위 선택은 첫 방문 세트 밖의 부위도 자유롭게 조합해야 한다', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  const look = randomLook();
  expect(look).toMatchObject({
    top: parts.top.at(-1),
    bottom: parts.bottom.at(-1),
    shoe: parts.shoe.at(-1),
    hair: parts.hair.at(-1),
    head: parts.head.at(-1),
  });
});

it('이미 저장한 모습이 있으면 무작위로 바꾸지 않는다', async () => {
  const setItem = vi.fn();
  const openLook = await visit({ getItem: () => '{"hair":"H03"}', setItem });
  expect(openLook()).toEqual({ ...defaultLook, hair: 'H03' });
  expect(setItem).not.toHaveBeenCalled();
});

it('저장소가 막혀 있어도 한 번 고른 모습은 장소를 옮기는 동안 바뀌지 않는다', async () => {
  const deny = () => {
    throw Error();
  };
  const openLook = await visit({ getItem: deny, setItem: deny });
  expect(openLook()).toBe(openLook());
});

it('기본 모습은 공용 몸체와 기본 옷, 단발, 꽃핀만 요청해야 한다', () => {
  expect(closetModels(defaultLook)).toEqual(['base', '00', 'H01', 'P00']);
});

it('원피스와 같은 신발은 한 번만 요청하며 가려진 하의와 비어 있는 장식은 빼야 한다', () => {
  expect(
    closetModels({
      ...defaultLook,
      top: 'D3',
      bottom: 'A1',
      shoe: 'D3',
      hair: 'H17',
      head: 'none',
      glasses: 'G04',
    }),
  ).toEqual(['base', 'D3', 'H17', 'G04']);
});

it('피부색 다섯 가지를 저장하고 다시 열어도 요청하는 모델은 같아야 한다', () => {
  const colors = Object.keys(skinColors) as (keyof typeof skinColors)[];
  expect(colors).toHaveLength(5);
  for (const skinColor of colors) {
    const look = { ...defaultLook, skinColor, eyeColor: 'blue' } as const;
    let saved = '';
    saveLook(look, {
      setItem: (_, data) => {
        saved = data;
      },
    });
    expect(readLook({ getItem: () => saved })).toEqual(look);
    expect(closetModels(look)).toEqual(closetModels(defaultLook));
  }
});

it('피부색이 없는 이전 착장이나 유효하지 않은 색은 기존 피치 톤으로 복원해야 한다', () => {
  for (const skinColor of [undefined, 'unknown', 'constructor']) {
    expect(readLook({ getItem: () => JSON.stringify({ skinColor, hair: 'H17' }) })).toMatchObject({
      skinColor: 'peach',
      hair: 'H17',
    });
  }
});

it('입장할 때 미리 받는 모델은 실제로 입힐 몸과 선택한 옷, 헤어, 장식만 한 번씩 포함해야 한다', () => {
  const look = {
    ...defaultLook,
    top: 'A1',
    shoe: 'A1',
    hair: 'H18',
    head: 'none',
    glasses: 'G02',
  } as const;
  expect(closetModels(look).map(id => closetModel(id).url)).toEqual([
    '/models/closet/v7/base.glb',
    '/models/closet/v6/A1.glb',
    '/models/closet/v7/00.glb',
    '/models/closet/v4/H18.glb',
    '/models/closet/v3/G02.glb',
  ]);
});

it('무릎 가중치를 보정한 몸과 의상은 새 모델을 받고 모양이 그대로인 선택 이미지는 재사용한다', () => {
  expect(closetModel('00')).toEqual({ kind: 'outfit', url: '/models/closet/v7/00.glb' });
  expect(closetModel('expressions')).toEqual({
    kind: 'accessory',
    url: '/models/closet/v7/expressions.glb',
  });
  expect(closetModel('base')).toEqual({ kind: 'base', url: '/models/closet/v7/base.glb' });
  for (const id of ['A3', 'B1', 'B2', 'B3', 'B4', 'C3', 'D1', 'D2', 'D3']) {
    expect(closetModel(id)).toEqual({ kind: 'outfit', url: '/models/closet/v6/' + id + '.glb' });
  }
  for (const id of ['00', 'A3', 'B2', 'B3', 'D1'] as const) {
    expect(closetThumbnail('top', id)).toBe('/models/closet/v2/thumbs/top-' + id + '.webp');
    expect(closetThumbnail('bottom', id)).toBe('/models/closet/v3/thumbs/bottom-' + id + '.webp');
  }
});

it('UV가 달라진 상의와 모자는 새 모델과 선택 이미지를 받으며 하의와 신발 이미지는 이전 캐시를 쓴다', () => {
  for (const id of ['A2', 'A4', 'B4', 'D2'] as const) {
    expect(closetModel(id)).toEqual({ kind: 'outfit', url: '/models/closet/v6/' + id + '.glb' });
    expect(closetThumbnail('top', id)).toBe('/models/closet/v5/thumbs/top-' + id + '.webp');
    expect(closetThumbnail('shoe', id)).toBe('/models/closet/v3/thumbs/shoe-' + id + '.webp');
    if (id !== 'D2')
      expect(closetThumbnail('bottom', id)).toBe('/models/closet/v3/thumbs/bottom-' + id + '.webp');
  }
  for (const id of ['T05', 'T06'] as const) {
    expect(closetModel(id)).toEqual({ kind: 'accessory', url: '/models/closet/v5/' + id + '.glb' });
    expect(closetThumbnail('head', id)).toBe('/models/closet/v5/thumbs/' + id + '.webp');
  }
  expect(closetModel('T04').url).toBe('/models/closet/v3/T04.glb');
  expect(closetThumbnail('head', 'T04')).toBe('/models/closet/v1/thumbs/T04.webp');
  expect(closetThumbnail('top', 'A1')).toBe('/models/closet/v2/thumbs/top-A1.webp');
  expect(closetThumbnail('top', 'B1')).toBe('/models/closet/v3/thumbs/top-B1.webp');
  expect(closetThumbnail('hair', 'H01')).toBe('/models/closet/v4/thumbs/H01.webp');
});

it('첫 착장의 눈·눈썹·입을 섞어도 공용 얼굴만 받고 다른 표정이 있으면 추가 파일을 한 번만 받아야 한다', () => {
  expect(closetModels({ ...defaultLook, eyes: 'E03', mouth: 'M01' })).toEqual(
    closetModels(defaultLook),
  );
  for (const face of [
    { eyes: 'E01' },
    { brows: 'B02' },
    { mouth: 'M02' },
    { eyes: 'E01', brows: 'B02', mouth: 'M02' },
  ] as const) {
    expect(
      closetModels({ ...defaultLook, ...face }).filter(id => id === 'expressions'),
    ).toHaveLength(1);
  }
});
