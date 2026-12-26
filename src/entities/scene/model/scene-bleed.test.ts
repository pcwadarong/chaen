import { describe, expect, it } from 'vitest';

import { resolveSceneBleed, widenFov } from '@/entities/scene/model/scene-bleed';

const PHONE = { height: 874, width: 402 };

describe('resolveSceneBleed', () => {
  it('세로 화면에서는 위아래 막대가 가린 높이만큼 키워야 한다', () => {
    expect(resolveSceneBleed(PHONE, { height: 714, width: 402 })).toBe(160);
  });

  it('돌려도 화면 크기가 그대로인 브라우저에서도 가로 화면의 막대 높이를 구해야 한다', () => {
    expect(resolveSceneBleed(PHONE, { height: 352, width: 874 })).toBe(50);
  });

  it('막대가 없으면 키우지 않아야 한다', () => {
    expect(resolveSceneBleed(PHONE, PHONE)).toBe(0);
  });

  it('키보드가 올라왔으면 키우지 않아야 한다', () => {
    expect(resolveSceneBleed(PHONE, { height: 420, width: 402 })).toBe(0);
  });

  it('화면을 나눠 쓰면 키우지 않아야 한다', () => {
    expect(resolveSceneBleed({ height: 1194, width: 834 }, { height: 1100, width: 400 })).toBe(0);
  });
});

describe('widenFov', () => {
  it('캔버스가 커지지 않으면 시야각이 그대로여야 한다', () => {
    expect(widenFov(38, 1)).toBeCloseTo(38);
  });

  it('보이는 자리의 끝이 원래 시야각의 끝과 같아야 한다', () => {
    const tangent = (fov: number) => Math.tan((fov * Math.PI) / 360);

    expect(tangent(widenFov(38, 1.5)) / 1.5).toBeCloseTo(tangent(38));
  });
});
