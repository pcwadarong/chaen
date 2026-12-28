// @vitest-environment node
import { expect, it } from 'vitest';

import {
  NOTEBOOK,
  notebookLines,
  notebookScale,
  paperEdge,
  turnDirection,
} from '@/widgets/project-lab/model/notebook-page';

it('책장을 넘기는 동안 책등은 제자리에 있고 양 끝에서는 종이가 각각 반대쪽에 놓여야 한다', () => {
  expect(paperEdge(1, 0)).toEqual([1, 0]);
  expect(paperEdge(1, 1)).toEqual([-1, 0]);
  for (const t of [0, 0.1, 0.4, 0.5, 0.7, 0.9, 1]) {
    expect(paperEdge(0, t)).toEqual([0, 0]);
    const [x, z] = paperEdge(1, t);
    expect(Math.hypot(x, z)).toBeLessThanOrEqual(1.00001);
    expect(z).toBeGreaterThanOrEqual(0);
  }
  expect(paperEdge(1, 0.5)[1]).toBeGreaterThan(0.85);
});

it('짧은 터치나 세로 스크롤은 무시하고 가로 스와이프만 책장을 넘겨야 한다', () => {
  expect(turnDirection(1, 1)).toBe(0);
  expect(turnDirection(-40, 80)).toBe(0);
  expect(turnDirection(-52, 10)).toBe(1);
  expect(turnDirection(60, 10)).toBe(-1);
});

it('공백으로 나눌 수 있는 제목은 단어 사이에서 줄을 바꾸고 남은 폭보다 긴 단어만 끊어야 한다', () => {
  expect(notebookLines('A brand new little world', 9, s => s.length, 6)).toEqual([
    'A brand',
    'new',
    'little',
    'world',
  ]);
  expect(notebookLines('기록하는사람의생활', 4, s => s.length, 2)).toEqual(['기록하는', '사람의…']);
});

it('세로로 긴 화면에서는 한 쪽이 화면 너비의 90% 이상이고 가로 화면에서는 두 쪽이 모두 보여야 한다', () => {
  const phone = 390 / 844;
  const desktop = 1088 / 640;
  const width = (NOTEBOOK.pageWidth * notebookScale(phone)) / phone;
  expect(width).toBeGreaterThan(0.9);
  expect(width).toBeLessThan(1);
  expect(NOTEBOOK.coverWidth * notebookScale(desktop)).toBeLessThan(desktop);
});

it('가운데에 쓸 제목은 줄 수를 늘리지 않고 끝에 한 단어만 남지 않게 폭을 조절해야 한다', () => {
  const measure = (text: string) => text.length;
  expect(notebookLines('밤의 작은 천문대 기록', 10, measure, 3)).toEqual([
    '밤의 작은',
    '천문대 기록',
  ]);
  expect(notebookLines('짧은 기록', 10, measure, 3)).toEqual(['짧은 기록']);
  expect(notebookLines('가나다라 마바사아 자차카타 파하', 4, measure, 3)).toEqual([
    '가나다라',
    '마바사아',
    '자차카…',
  ]);
});

it('짧은 마지막 줄이 남는 설명은 같은 줄 수 안에서 너비를 고르게 나눠야 한다', () => {
  const measure = (text: string) => text.length;
  expect(notebookLines('One two three four', 14, measure, 5)).toEqual(['One two', 'three four']);
  expect(notebookLines('작은 별 하나를 관측한 날', 12, measure, 4)).toEqual([
    '작은 별 하나를',
    '관측한 날',
  ]);
});

it('일본어는 공백이 없어도 단어 사이에서 줄을 고르고 닫는 문장 부호를 앞말에 붙여야 한다', () => {
  const lines = notebookLines('明日は、晴れです。', 7, text => text.length, 3);
  expect(lines).toEqual(['明日は、', '晴れです。']);
  expect(
    notebookLines('観測記録、星空。', 4, text => text.length, 3).every(
      line => !/^([、。])/.test(line),
    ),
  ).toBe(true);
});

it('긴 영문이나 프랑스어가 잘려도 결합 문자를 분리하거나 말줄임표만 남기지 않아야 한다', () => {
  const lines = notebookLines('e\u0301te\u0301baie', 3, text => text.normalize().length, 2);
  expect(lines.map(line => line.normalize())).toEqual(['été', 'ba…']);
  expect(notebookLines('A long word — still more', 12, text => text.length, 1)).toEqual([
    'A long word…',
  ]);
});

it('설명에 가운데점이 있어도 줄 첫머리에서 목록 기호처럼 보이지 않아야 한다', () => {
  expect(notebookLines('MVC · MVP · Flux', 11, s => s.length, 4)).toEqual(['MVC ·', 'MVP · Flux']);
});
