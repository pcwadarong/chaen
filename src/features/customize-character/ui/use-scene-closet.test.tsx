// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';

import { useSceneCloset } from '@/features/customize-character/ui/use-scene-closet';

it.each([
  { entry: '꾸미기 주소로 바로 들어오면', initialOpen: true },
  { entry: '걷다가 메뉴에서 꾸미기를 열면', initialOpen: false },
])('$entry 기존 장면에 회전과 손 인사를 전달할 수 있어야 한다', ({ initialOpen }) => {
  const { result } = renderHook(() => useSceneCloset(initialOpen));
  if (!initialOpen) {
    expect(result.current.portrait).toBeUndefined();
    act(() => result.current.open());
  }
  expect(result.current.portrait?.live).toMatchObject({ yaw: 0, waveAt: -Infinity });
});
