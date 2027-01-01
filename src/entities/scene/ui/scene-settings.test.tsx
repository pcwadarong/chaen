import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'use-intl';

import { pickSceneQuality, setSceneQualityAuto } from '@/entities/scene/model/scene-quality';
import { SceneSettings } from '@/entities/scene/ui/scene-settings';
import { koMessages } from '@/i18n/testing/ko-messages';

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    prefetch: _prefetch,
    ...props
  }: React.ComponentProps<'a'> & { href: string; prefetch?: boolean }) => <a {...props} />,
}));

const open = (props: React.ComponentProps<typeof SceneSettings> = {}) => {
  render(
    <IntlProvider locale="ko" messages={koMessages}>
      <SceneSettings {...props} />
      <button type="button">바깥</button>
    </IntlProvider>,
  );
  const trigger = screen.getByRole('button', { name: /설정/ });
  trigger.focus();
  fireEvent.click(trigger);

  return trigger;
};

describe('SceneSettings', () => {
  beforeEach(() => {
    pickSceneQuality('high');
    setSceneQualityAuto(true);
  });

  it('창이 닫혀 있을 때 화질이 바뀌면 설정은 다시 그리지 않고 다음에 열 때 새 단계를 보여야 한다', () => {
    const renderSettings = vi.fn();
    render(
      <IntlProvider locale="ko" messages={koMessages}>
        <React.Profiler id="settings" onRender={renderSettings}>
          <SceneSettings />
        </React.Profiler>
      </IntlProvider>,
    );
    renderSettings.mockClear();

    act(() => pickSceneQuality('low'));

    expect(renderSettings).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /설정/ }));
    expect(screen.getByRole('button', { name: '낮음' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('소리가 나는 장면에서만, 소리 스위치가 있고 누르면 바뀌어야 한다', () => {
    const setOn = vi.fn();
    open({ sound: { isOn: () => false, setOn } });
    const sound = screen.getByRole('switch', { name: '소리' });
    fireEvent.click(sound);

    expect(setOn).toHaveBeenCalledExactlyOnceWith(true);
    expect(sound.getAttribute('aria-checked')).toBe('true');
  });

  it('소리가 안 들리는 까닭은, 도움말을 눌렀을 때만 보이고 소리는 그대로여야 한다', () => {
    const setOn = vi.fn();
    open({ sound: { isOn: () => true, setOn } });
    const help = screen.getByText(koMessages.Scene.soundHelp);
    expect(help.hidden).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: koMessages.Scene.soundHelpLabel }));

    expect(help.hidden).toBe(false);
    expect(setOn).not.toHaveBeenCalled();
  });

  it('캐릭터가 있는 장면이라면, 설정에서 꾸미기를 열 수 있어야 한다', () => {
    const customize = vi.fn();
    open({ onCustomize: customize });
    fireEvent.click(screen.getByRole('button', { name: koMessages.Closet.entry }));

    expect(customize).toHaveBeenCalledOnce();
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

  it('포인터로 열 때 버튼에 초점이 잡히지 않는 브라우저도 Escape로 닫으면 메뉴로 돌아와야 한다', async () => {
    render(
      <IntlProvider locale="ko" messages={koMessages}>
        <SceneSettings />
      </IntlProvider>,
    );
    const trigger = screen.getByRole('button', { name: /설정/ });
    fireEvent.click(trigger, { detail: 1 });
    await waitFor(() =>
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true),
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.activeElement).toBe(trigger);
  });

  it('메뉴를 누르면, 창을 닫아 이어서 걸을 수 있어야 한다', () => {
    const change = vi.fn();
    open({ onOpenChange: change });
    const link = screen.getByRole('link', { name: '갤러리' });
    expect(link.getAttribute('href')).toBe('/?at=gallery&from=gallery');
    fireEvent.click(link);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(change).toHaveBeenLastCalledWith(false);
  });

  it('3D를 그리지 못한 화면이라면, 화질과 조작법 없이 메뉴만 있어야 한다', () => {
    open({ isSceneless: true });

    expect(screen.getByRole('link', { name: '갤러리' }).getAttribute('href')).toBe(
      '/gallery?reading=1',
    );
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText('조작법')).toBeNull();
  });

  it('바깥을 눌러 닫으면, 이어 누른 스페이스가 설정을 다시 열지 않게 초점을 돌려주지 않아야 한다', async () => {
    const trigger = open();
    await waitFor(() => expect(document.activeElement).not.toBe(trigger));
    fireEvent.pointerDown(screen.getByRole('button', { name: '바깥' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(trigger);
  });
});
