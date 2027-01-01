// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'use-intl';
import { afterEach, expect, it, vi } from 'vitest';

import { SceneEntry } from '@/entities/scene/ui/scene-entry';
import { koMessages } from '@/i18n/testing/ko-messages';

import '@testing-library/jest-dom/vitest';

/** 실제 진입 화면에서 쓰는 한국어 안내를 렌더링합니다. */
const entry = (village: boolean, ready = false) => (
  <IntlProvider locale="ko" messages={koMessages} timeZone="Asia/Seoul">
    <SceneEntry village={village} ready={ready} />
  </IntlProvider>
);

afterEach(() => {
  vi.useRealTimers();
});

it('마을 준비가 길면 2초마다 안내가 한 번씩 바뀌고 마지막 문구를 유지해야 한다', () => {
  vi.useFakeTimers();
  render(entry(true));
  const status = screen.getByRole('status');
  expect(status).toHaveTextContent('마을로 가는 중…');
  for (const message of ['오두막 짓는 중…', '모닥불 피우는 중…', '토끼 밥 주는 중…']) {
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(status).toHaveTextContent(message);
  }
  act(() => {
    vi.advanceTimersByTime(8000);
  });
  expect(status).toHaveTextContent('토끼 밥 주는 중…');
});

it('첫 프레임이 준비되면 남은 문구를 기다리지 않고 안내와 예약된 교체를 해제해야 한다', () => {
  vi.useFakeTimers();
  const { rerender } = render(entry(true));
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  rerender(entry(true, true));
  expect(screen.queryByRole('status')).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});

it('실내에서는 기다림이 길어도 마을 문구로 바뀌지 않아야 한다', () => {
  vi.useFakeTimers();
  render(entry(false));
  act(() => {
    vi.advanceTimersByTime(8000);
  });
  expect(screen.getByRole('status')).toHaveTextContent(koMessages.Scene.enteringRoom);
});
