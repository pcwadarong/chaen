import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import React from 'react';

import { pickSceneQuality, setSceneQualityAuto } from '@/entities/scene/model/scene-quality';
import { SceneSettings } from '@/entities/scene/ui/scene-settings';
import { koMessages } from '@/i18n/testing/ko-messages';

const open = (props: React.ComponentProps<typeof SceneSettings> = {}) => {
  render(
    <NextIntlClientProvider locale="ko" messages={koMessages}>
      <SceneSettings {...props} />
      <button type="button">바깥</button>
    </NextIntlClientProvider>,
  );
  const trigger = screen.getByRole('button', { name: '설정' });
  trigger.focus();
  fireEvent.click(trigger);

  return trigger;
};

describe('SceneSettings', () => {
  beforeEach(() => {
    pickSceneQuality('high');
    setSceneQualityAuto(true);
  });

  it('소리가 나는 장면에서만, 소리 스위치가 있고 누르면 바뀌어야 한다', () => {
    const setOn = vi.fn();
    open({ sound: { isOn: () => false, setOn } });
    const sound = screen.getByRole('switch', { name: '소리' });
    fireEvent.click(sound);

    expect(setOn).toHaveBeenCalledExactlyOnceWith(true);
    expect(sound.getAttribute('aria-checked')).toBe('true');
  });

  it('소리가 없는 장면이라면, 소리 스위치가 없어야 한다', () => {
    open();

    expect(screen.queryByRole('switch', { name: '소리' })).toBeNull();
  });

  it('화질 자동을 끄면, 단계를 고를 수 있고 다시 켜면 단계가 사라져야 한다', () => {
    open();
    const auto = screen.getByRole('switch', { name: '화질 자동' });
    expect(auto.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('button', { name: '낮음' })).toBeNull();

    fireEvent.click(auto);
    const low = screen.getByRole('button', { name: '낮음' });
    fireEvent.click(low);
    expect(low.getAttribute('aria-pressed')).toBe('true');
    expect(auto.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(auto);
    expect(auto.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('button', { name: '낮음' })).toBeNull();
  });

  it('Escape로 닫으면, 초점이 설정 버튼으로 돌아오고 닫혔다고 알려야 한다', () => {
    const change = vi.fn();
    const trigger = open({ onOpenChange: change });
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(change.mock.calls).toEqual([[true], [false]]);
  });

  it('바깥을 눌러 닫으면, 이어 누른 스페이스가 설정을 다시 열지 않게 초점을 돌려주지 않아야 한다', async () => {
    const trigger = open();
    await waitFor(() => expect(document.activeElement).not.toBe(trigger));
    fireEvent.pointerDown(screen.getByRole('button', { name: '바깥' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(trigger);
  });
});
