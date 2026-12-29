/* @vitest-environment node */

import { describe, expect, it } from 'vitest';

import { type PickTarget, pickTarget } from '@/widgets/gallery-room/model/room-picking';

const ORIGIN = [0, 0, 5] as const;
const FORWARD = [0, 0, -1] as const;

/** 카메라를 바라보는 1x1 액자입니다. */
const createArt = (index: number, z: number): PickTarget => ({
  center: [0, 0, z],
  index,
  kind: 'art',
  shape: 'quad',
  toRight: [0.5, 0, 0],
  toTop: [0, 0.5, 0],
});

/** 가운데가 (0, 0, z)인 1x1x1 상자입니다. */
const box = (z: number) =>
  ({ max: [0.5, 0.5, z + 0.5], min: [-0.5, -0.5, z - 0.5], shape: 'box' }) as const;

describe('pickTarget', () => {
  it('겹쳐 보이면 앞에 있는 액자를 골라야 한다', () => {
    const targets = [createArt(0, -2), createArt(1, 0)];

    expect(pickTarget(targets, ORIGIN, FORWARD, 0)).toEqual({ index: 1, isFigure: false });
  });

  it('같은 거리는 먼저 등록한 대상을 고르고, 피규어 앞을 막는 물체가 있으면 조명 우선권을 유지해야 한다', () => {
    expect(pickTarget([createArt(2, 0), createArt(1, 0)], ORIGIN, FORWARD, 0).index).toBe(2);
    const targets: PickTarget[] = [
      { ...box(-1), kind: 'figure' },
      { ...box(2), kind: 'lamp', lamp: 'stand' },
      { ...box(1), kind: 'occluder' },
    ];
    expect(pickTarget(targets, ORIGIN, FORWARD, 0)).toEqual({
      index: -1,
      isFigure: false,
      lamp: 'stand',
    });
  });

  it('파티션 뒤의 액자는 고르지 않아야 한다', () => {
    const targets: PickTarget[] = [createArt(0, -2), { ...box(1), kind: 'occluder' }];

    expect(pickTarget(targets, ORIGIN, FORWARD, 0).index).toBe(-1);
  });

  it('작품에 다가가며 걷어낸 파티션은 뒤의 액자를 가리지 않아야 한다', () => {
    const targets: PickTarget[] = [createArt(0, -2), { ...box(1), kind: 'occluder' }];

    expect(pickTarget(targets, ORIGIN, FORWARD, 5).index).toBe(0);
  });

  it('액자의 뒷면과 액자 바깥은 고르지 않아야 한다', () => {
    const targets = [createArt(0, 0)];

    expect(pickTarget(targets, [0, 0, -5], [0, 0, 1], 0).index).toBe(-1);
    expect(pickTarget(targets, [0.6, 0, 5], FORWARD, 0).index).toBe(-1);
  });

  it('조명을 누를 자리가 피규어를 덮어도, 피규어를 누르면 피규어를 골라야 한다', () => {
    const lamp: PickTarget = { ...box(1), kind: 'lamp', lamp: 'stand' };
    const figure: PickTarget = { ...box(-1), kind: 'figure' };

    expect(pickTarget([lamp, figure], ORIGIN, FORWARD, 0)).toEqual({ index: -1, isFigure: true });
    expect(pickTarget([lamp], ORIGIN, FORWARD, 0)).toEqual({
      index: -1,
      isFigure: false,
      lamp: 'stand',
    });
  });
});

it('화분이 앞을 가리면 그 잎만 고르고 걷어낸 화분은 뒤의 작품을 가로채지 않아야 한다', () => {
  const touch = () => {};
  const targets: PickTarget[] = [createArt(0, 0), { ...box(2), kind: 'plant', touch }];
  expect(pickTarget(targets, ORIGIN, FORWARD, 0).touch).toBe(touch);
  expect(pickTarget(targets, ORIGIN, FORWARD, 4)).toEqual({ index: 0, isFigure: false });
});
