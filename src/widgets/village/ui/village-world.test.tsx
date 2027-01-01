import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';

import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import { startVillage } from '@/widgets/village/model/playcanvas/start-village';
import { VillageWorld } from '@/widgets/village/ui/village-world';

vi.mock('@/shared/lib/react/client-only', async () => {
  const { VillageCanvas } = await import('@/widgets/village/ui/village-canvas');

  return { clientOnly: () => VillageCanvas };
});
vi.mock('@/shared/lib/three/use-render-when-visible', () => ({
  useCanvasVisibilityFrameloop: () => 'always',
}));
vi.mock('@/widgets/village/model/playcanvas/start-village', () => ({
  startVillage: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/entities/scene/lib/use-scene-bleed', () => ({ useSceneBleed: vi.fn(() => 0) }));
vi.mock('@/features/change-preferences/ui/scene-preferences', () => ({
  ScenePreferences: () => null,
}));
const navigation = vi.hoisted(() => ({
  next: undefined as { pathname: string; search: string } | undefined,
  query: '',
  replace: vi.fn(),
}));
vi.mock('react-router', () => ({
  useLocation: () => ({ pathname: '/ko', search: navigation.query }),
  useNavigation: () => ({ location: navigation.next }),
  useSearchParams: () => [new URLSearchParams(navigation.query)],
}));
vi.mock('use-intl', () => ({
  useLocale: () => 'ko',
  useTranslations: () => (key: string) => key,
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string | { pathname: string; query: Record<string, string> };
  }) => (
    <a
      href={typeof href === 'string' ? href : `${href.pathname}?${new URLSearchParams(href.query)}`}
    >
      {children}
    </a>
  ),
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn(), replace: navigation.replace }),
}));
vi.mock('@/shared/lib/dom/use-scene-webgl-availability', () => ({
  useSceneWebglAvailability: vi.fn(),
}));

/** 마을이 그려진 뒤의 화면을 엽니다. */
const openVillage = (guestbook?: React.ReactNode) => {
  vi.mocked(useSceneWebglAvailability).mockReturnValue(true);
  render(<VillageWorld canPickTime={false} guestbook={guestbook} />);
  const [props] = vi.mocked(startVillage).mock.calls.at(-1)!;
  act(() => props.onReady());

  return props;
};

describe('VillageWorld', () => {
  beforeEach(() => {
    window.localStorage.clear();
    navigation.query = '';
    navigation.next = undefined;
    navigation.replace.mockClear();
  });

  it('시간대를 고르지 않았다면 관리자 권한이 뒤늦게 확인돼도 마을과 캐릭터를 다시 만들지 않아야 한다', () => {
    vi.mocked(useSceneWebglAvailability).mockReturnValue(true);
    const { rerender } = render(<VillageWorld canPickTime={false} />);
    rerender(<VillageWorld canPickTime />);
    expect(startVillage).toHaveBeenCalledTimes(1);
  });

  it('미리보기를 허용한 경우에만 방문자의 계절 대신 주소에서 고른 계절로 마을을 그려야 한다', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 2, 1, 12));
      vi.mocked(useSceneWebglAvailability).mockReturnValue(true);
      navigation.query = 'time=morning&season=winter';
      const { rerender } = render(<VillageWorld canPickTime={false} />);
      expect(startVillage).toHaveBeenLastCalledWith(expect.objectContaining({ season: 'spring' }));

      rerender(<VillageWorld canPickTime />);
      expect(startVillage).toHaveBeenLastCalledWith(
        expect.objectContaining({ season: 'winter', time: 'morning' }),
      );
      navigation.query = 'time=morning&season=autumn';
      rerender(<VillageWorld canPickTime />);
      expect(startVillage).toHaveBeenLastCalledWith(expect.objectContaining({ season: 'autumn' }));
    } finally {
      vi.useRealTimers();
    }
  });

  it('시간대를 바꿔 캔버스를 교체하면 새 마을의 첫 프레임까지 조작을 숨겨야 한다', () => {
    vi.mocked(useSceneWebglAvailability).mockReturnValue(true);
    navigation.query = 'time=morning';
    const { rerender } = render(<VillageWorld canPickTime />);
    act(() => vi.mocked(startVillage).mock.calls.at(-1)![0].onReady());
    expect(screen.getByRole('button', { name: 'jump' })).toBeTruthy();
    navigation.query = 'time=evening';
    rerender(<VillageWorld canPickTime />);
    expect(screen.queryByRole('button', { name: 'jump' })).toBeNull();
    expect(screen.getByRole('status')).toBeTruthy();
    // 저녁 장면이 준비되기 전에 다시 아침을 선택해도 이전 캔버스의 준비 상태를 쓰지 않습니다.
    navigation.query = 'time=morning';
    rerender(<VillageWorld canPickTime />);
    expect(screen.queryByRole('button', { name: 'jump' })).toBeNull();
    act(() => vi.mocked(startVillage).mock.calls.at(-1)![0].onReady());
    expect(screen.getByRole('button', { name: 'jump' })).toBeTruthy();
  });

  it('3D를 쓸 수 없는 기기라면, 안내와 함께 모든 페이지로 가는 링크를 보여줘야 한다', () => {
    vi.mocked(useSceneWebglAvailability).mockReturnValue(false);
    render(<VillageWorld canPickTime={false} guestbook={<p>방명록 내용</p>} />);

    expect(screen.queryByText('unavailable')).not.toBeNull();
    expect(
      screen
        .getAllByRole('link')
        .map(link => link.getAttribute('href'))
        .sort(),
    ).toEqual(['/articles', '/gallery?reading=1', '/guest', '/project', '/resume']);
  });

  it('3D를 쓸 수 있는데 마을을 불러오지 못했다면, 기기 탓이라고 하지 않고 다시 시도할 수 있어야 한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    try {
      vi.mocked(useSceneWebglAvailability).mockReturnValue(true);
      vi.mocked(startVillage).mockRejectedValueOnce(new Error('엔진을 받지 못했습니다.'));
      render(<VillageWorld canPickTime={false} />);

      expect((await screen.findByRole('alert')).textContent).toBe('loadError');
      expect(screen.queryByText('unavailable')).toBeNull();
      expect(screen.getByRole('link', { name: /links.resume/ })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'retry' }));
      expect(reload).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
      vi.mocked(console.error).mockRestore();
    }
  });

  it('3D를 쓸 수 없는 기기라면, 목록을 끝까지 내릴 수 있게 스크롤을 붙들지 않아야 한다', () => {
    openVillage();
    expect(useSceneBleed).toHaveBeenCalled();
    cleanup();
    vi.mocked(useSceneBleed).mockClear();

    vi.mocked(useSceneWebglAvailability).mockReturnValue(false);
    render(<VillageWorld canPickTime={false} />);
    expect(useSceneBleed).not.toHaveBeenCalled();
  });

  it('게시판에서 방명록을 열면 걷기와 점프를 멈추고 닫을 때 같은 마을에서 조작을 재개해야 한다', () => {
    const { getProps, input, onEntrance } = openVillage(<p>방명록 내용</p>);
    expect(screen.queryByText('방명록 내용')).toBeNull();
    act(() => onEntrance('board'));
    input.setStick({ x: 1, y: 0 });
    input.requestJump();
    const trigger = screen.getByRole('button', { name: 'links.guest' });
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog').textContent).toContain('방명록 내용');
    expect(getProps().isPaused).toBe(true);
    expect(input.readMove().x).toBe(0);
    expect(input.takeJump()).toBe(false);
    expect(screen.queryByRole('button', { hidden: true, name: 'jump' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getProps().isPaused).toBe(false);
    expect(startVillage).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(trigger);
    expect(screen.getByRole('button', { name: 'links.guest' })).toBe(trigger);
  });

  it('방명록 모듈을 받지 못해도 대화상자를 닫고 원래 마을에서 계속 걸을 수 있어야 한다', async () => {
    const BrokenGuestbook = React.lazy(async () => {
      throw new Error('chunk unavailable');
    });
    const { getProps, onEntrance } = openVillage(<BrokenGuestbook />);
    act(() => onEntrance('board'));
    const trigger = screen.getByRole('button', { name: 'links.guest' });
    fireEvent.click(trigger);
    expect((await screen.findByRole('alert')).textContent).toContain('loadError');
    expect(screen.getByRole('link', { name: 'title' }).getAttribute('href')).toBe('/guest');
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(getProps().isPaused).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(startVillage).toHaveBeenCalledTimes(1);
  });

  it('점프 버튼은, 손가락이 닿을 때 한 번만 뛰고 키보드로도 뛰어야 한다', () => {
    const { input } = openVillage();
    const button = screen.getByRole('button', { hidden: true, name: 'jump' });

    fireEvent.pointerDown(button);
    expect(input.takeJump()).toBe(true);
    fireEvent.click(button, { detail: 1 });
    expect(input.takeJump()).toBe(false);
    fireEvent.click(button, { detail: 0 });
    expect(input.takeJump()).toBe(true);
  });

  it('3D 마을이라면, 건물 앞으로 가는 메뉴와 글 화면으로 가는 링크가 있어야 한다', () => {
    openVillage();

    expect(
      screen
        .getAllByRole('link')
        .map(link => link.getAttribute('href'))
        .sort(),
    ).toEqual([
      '/?at=board&from=guest',
      '/?at=gallery&from=gallery',
      '/?at=lab&from=articles',
      '/?at=lab&from=project',
      '/?at=office&from=resume',
      '/?reading=1',
      '/articles',
      '/gallery?reading=1',
      '/guest',
      '/project',
      '/resume',
    ]);
  });

  it('메뉴로 왔다면, 고른 자리를 마을에 알리고 다시 고를 수 있게 주소에서 지워야 한다', () => {
    navigation.query = 'at=office&time=night';
    const { getProps } = openVillage();

    expect(getProps().arrival).toEqual({ stop: 'office' });
    expect(navigation.replace).toHaveBeenCalledWith('/?time=night', { scroll: false });
  });

  it('마을을 준비하는 중에 다른 페이지로 가면 준비를 미루고, 이동이 취소되면 같은 마을을 이어서 준비해야 한다', () => {
    vi.mocked(useSceneWebglAvailability).mockReturnValue(true);
    const { rerender } = render(<VillageWorld canPickTime={false} />);
    const { getProps } = vi.mocked(startVillage).mock.calls.at(-1)![0];
    expect(getProps().isLeaving).toBe(false);

    navigation.next = { pathname: '/ko/resume', search: '' };
    rerender(<VillageWorld canPickTime={false} />);
    expect(getProps().isLeaving).toBe(true);
    navigation.next = { pathname: '/ko', search: '?at=gallery&from=gallery' };
    rerender(<VillageWorld canPickTime={false} />);
    expect(getProps().isLeaving).toBe(false);
    expect(startVillage).toHaveBeenCalledTimes(1);
  });

  it('사무실 앞에서 메뉴로 기록을 골랐다면, 주소에서 자리를 지운 뒤에도 글 화면은 기록으로 이어져야 한다', () => {
    const toggle = () => screen.getByRole('link', { name: '3DLo-fi' }).getAttribute('href');
    vi.mocked(useSceneWebglAvailability).mockReturnValue(true);
    const { rerender } = render(<VillageWorld canPickTime={false} />);
    const { onEntrance } = vi.mocked(startVillage).mock.calls.at(-1)![0];
    expect(toggle()).toBe('/?reading=1');
    act(() => onEntrance('office'));
    expect(toggle()).toBe('/resume');

    navigation.query = 'at=lab&from=articles';
    rerender(<VillageWorld canPickTime={false} />);
    expect(navigation.replace).toHaveBeenLastCalledWith('/?from=articles', { scroll: false });
    navigation.query = 'from=articles';
    rerender(<VillageWorld canPickTime={false} />);
    act(() => onEntrance('lab'));
    expect(toggle()).toBe('/articles');
    act(() => onEntrance(null));
    expect(toggle()).toBe('/articles');
    expect(startVillage).toHaveBeenCalledTimes(1);
  });

  it('입구에서 E를 누르면 별도 안내 없이 메뉴가 열리고, 닫으면 토끼가 출발하고 초점은 읽기 버튼으로 돌아와야 한다', () => {
    const { getProps, onEntrance } = openVillage();
    expect(screen.queryByText('keyHint')).toBeNull();
    act(() => onEntrance('guide'));
    const read = screen.getByRole('button', { name: 'guide.read' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(window, { code: 'KeyE', key: 'ㄷ' });
    const menu = within(screen.getByRole('dialog', { name: 'menu' }));
    expect(menu.queryByRole('heading', { name: 'guide.title' })).toBeNull();
    expect(menu.queryByRole('button', { name: 'readerClose' })).toBeNull();
    expect(menu.getByRole('button', { name: 'entry' })).toBeTruthy();
    expect(getProps().guideFinished).toBe(false);
    expect(getProps().isPaused).toBe(true);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.activeElement).toBe(read);
    expect(getProps().isPaused).toBe(false);
    expect(getProps().guideFinished).toBe(true);
    act(() => onEntrance(null));
    expect(screen.queryByRole('button', { name: 'guide.read' })).toBeNull();
  });

  it('마을에서 안내판을 눌러 메뉴를 열면, 메뉴를 닫은 뒤에만 토끼가 출발해야 한다', () => {
    const { getProps, input } = openVillage();
    input.setStick({ x: 1, y: 0 });
    input.requestJump();
    act(() => getProps().onReadGuide());
    expect(input.readMove().x).toBe(0);
    expect(input.takeJump()).toBe(false);

    const menu = screen.getByRole('dialog');
    const office = within(menu).getByRole('link', { name: 'resume' });
    expect(office.getAttribute('href')).toBe('/?at=office&from=resume');
    expect(getProps().isPaused).toBe(true);
    expect(getProps().guideFinished).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'menu' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getProps().isPaused).toBe(false);
    expect(getProps().guideFinished).toBe(true);
    expect(startVillage).toHaveBeenCalledTimes(1);
  });

  it('벤치 앞에서는 한글 자판의 E와 터치로 앉고 일어나며 설정을 연 동안에는 동작하지 않는다', () => {
    const { onEntrance } = openVillage();
    const sit = vi.fn(),
      stand = vi.fn();
    act(() => onEntrance({ label: 'sit', act: sit }));
    fireEvent.keyDown(window, { code: 'KeyE', key: 'ㄷ' });
    fireEvent.keyDown(window, { code: 'KeyE', repeat: true });
    expect(sit).toHaveBeenCalledTimes(1);
    act(() => onEntrance({ label: 'stand', act: stand }));
    fireEvent.click(screen.getByRole('button', { name: 'stand' }));
    fireEvent.click(screen.getByRole('button', { name: /settings/ }));
    fireEvent.keyDown(window, { code: 'KeyE' });
    expect(stand).toHaveBeenCalledTimes(1);
  });

  it('문 앞에 서면 들어가는 링크가 보이고, 떠나면 사라져야 한다', () => {
    const { onEntrance } = openVillage();

    act(() => onEntrance('office'));
    expect(screen.getByRole('link', { name: 'links.office' }).getAttribute('href')).toBe(
      '/resume?office=1',
    );
    act(() => onEntrance(null));
    expect(screen.queryByRole('link', { name: 'links.office' })).toBeNull();
  });

  it('걷는 중에 설정을 열면, 걸음을 멈추고 닫으면 다시 걸어야 한다', () => {
    const { getProps, input } = openVillage();
    input.setStick({ x: 1, y: 0 });
    fireEvent.click(screen.getByRole('button', { name: /settings/ }));
    expect(getProps().isPaused).toBe(true);
    expect(input.readMove().x).toBe(0);

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getProps().isPaused).toBe(false);
    expect(getProps().guideFinished).toBe(false);
  });
});
