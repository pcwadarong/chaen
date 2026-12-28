// @vitest-environment node
import { expect, it } from 'vitest';

import { labChange } from '@/widgets/project-lab/model/lab-frame';

const desk = {
  atDesk: true,
  reading: false,
  selected: 1,
  disks: [],
  reduced: false,
  bleed: 0,
  aim: { yaw: 0, pitch: 0 },
  page: null,
};

it('디스켓을 다 읽어 링크만 열리면 새 props로 같은 방을 다시 그리지 않아야 한다', () => {
  const ready = { ...desk, aim: { ...desk.aim }, onLoaded: () => {} };
  expect(labChange(desk, ready)).toBe('idle');
});

it('노트를 들거나 빛을 가리는 물체가 바뀌면 그림자를 갱신하고 종이만 넘기면 그림자를 재사용해야 한다', () => {
  const notes = { ...desk, reading: true };
  expect(labChange(undefined, desk)).toBe('scene');
  expect(labChange(desk, notes)).toBe('scene');
  expect(labChange(desk, { ...desk, selected: 2 })).toBe('scene');
  expect(labChange(desk, { ...desk, disks: [] })).toBe('scene');
  expect(labChange(desk, { ...desk, aim: { yaw: 5, pitch: 0 } })).toBe('scene');
  expect(
    labChange(notes, {
      ...notes,
      page: {
        locale: 'ko',
        index: 1,
        left: {
          title: '글',
          date: null,
          thumbnail: null,
          summary: '',
          linkLabel: null,
          href: null,
        },
        right: null,
      },
    }),
  ).toBe('paper');
});
