// @vitest-environment node
import { expect, it } from 'vitest';

import {
  NOTEBOOK,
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

it('세로로 긴 화면에서는 한 쪽이 화면 너비의 90% 이상이고 가로 화면에서는 두 쪽이 모두 보여야 한다', () => {
  const phone = 390 / 844;
  const desktop = 1088 / 640;
  const width = (NOTEBOOK.pageWidth * notebookScale(phone)) / phone;
  expect(width).toBeGreaterThan(0.9);
  expect(width).toBeLessThan(1);
  expect(NOTEBOOK.coverWidth * notebookScale(desktop)).toBeLessThan(desktop);
});
