// @vitest-environment node
import {
  AppBase,
  AppOptions,
  type CameraComponent,
  Entity,
  NullGraphicsDevice,
  RenderComponentSystem,
  StandardMaterial,
} from 'playcanvas';
import { beforeEach, expect, it, vi } from 'vitest';

import type { NotebookPage } from '@/widgets/project-lab/model/notebook-page';
import { createLabBook } from '@/widgets/project-lab/model/playcanvas/lab-book';

const { print, setBrightness, bend } = vi.hoisted(() => ({
  print: vi.fn(),
  setBrightness: vi.fn(),
  bend: vi.fn(),
}));
vi.mock('@/widgets/project-lab/model/playcanvas/lab-paper', () => ({
  createSpread: () => ({ left: { bend }, right: { bend }, print, setBrightness }),
}));

beforeEach(() => vi.clearAllMocks());

/** 화면 없이 책 한 권을 움직여 봅니다. */
const withBook = (
  run: (step: (page: NotebookPage | null, reduced?: boolean) => string) => void,
  brightness = 1,
) => {
  const canvas = {} as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  options.componentSystems = [RenderComponentSystem];
  app.init(options);
  const material = new StandardMaterial();
  try {
    const book = createLabBook(app, app.root, material, vi.fn());
    const camera = { entity: new Entity('eye', app) } as CameraComponent;
    book.setDeskBrightness(brightness);
    run((page, reduced = true) =>
      book.update(1 / 60, camera, 1.5, page !== null, page, reduced, 32),
    );
  } finally {
    material.destroy();
    app.destroy();
  }
};

const page: NotebookPage = {
  index: 0,
  locale: 'ko',
  heading: '연구 기록',
  left: [{ title: '관측 일지', date: null, thumbnail: null, href: null }],
  right: [],
  marked: null,
};

it('노트를 덮어 책상으로 돌려놓으면 처음의 그림으로 한 번만 돌아가고 다시 열면 같은 글도 표시해야 한다', () => {
  withBook(step => {
    for (const next of [page, null, null, page]) step(next);
  }, 0.28);
  expect(print.mock.calls).toEqual([[null], [page], [null], [page]]);
  expect(setBrightness.mock.calls).toEqual([[0.28], [1], [0.28], [1]]);
});

it('책장을 넘기는 중에 형광펜이 다른 줄로 옮겨 가면 넘김을 멈추지 않고 다시 인쇄해야 한다', () => {
  withBook(step => {
    step(page);
    const next = { ...page, index: 1, heading: null };
    expect(step(next, false)).toBe('turn');
    const marked = { ...next, marked: 0 };
    bend.mockClear();
    expect(step(marked, false)).toBe('turn');
    expect(print).toHaveBeenLastCalledWith(marked);
    // 처음 자리로 되돌리지 않고 휘어 가던 두 장만 이어서 움직입니다.
    expect(bend).toHaveBeenCalledTimes(2);
  });
});
