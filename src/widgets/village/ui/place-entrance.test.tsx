import { fireEvent, render, screen } from '@testing-library/react';
import React, { type ComponentProps } from 'react';

import { PlaceEntrance } from '@/widgets/village/ui/place-entrance';

const push = vi.hoisted(() => vi.fn());

vi.mock('use-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    prefetch: _prefetch,
    viewTransition: _viewTransition,
    ...props
  }: ComponentProps<'a'> & { prefetch?: boolean; viewTransition?: boolean }) => (
    <a
      {...props}
      onClick={event => {
        props.onClick?.(event);
        event.preventDefault();
      }}
    />
  ),
  useRouter: () => ({ push }),
}));

describe('PlaceEntrance', () => {
  beforeEach(() => push.mockClear());
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('연구실 문 앞이라면, 3D 연구실로 들어가는 버튼 하나만 있어야 한다', () => {
    render(<PlaceEntrance placeId="lab" />);

    expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([
      '/project?lab=1',
    ]);
    fireEvent.keyDown(window, { code: 'KeyE' });
    expect(push).toHaveBeenCalledExactlyOnceWith('/project?lab=1', { viewTransition: true });
  });

  it('방명록이 없는 마을의 게시판은 링크와 E 모두 기존 방명록 페이지로 연결해야 한다', () => {
    render(<PlaceEntrance placeId="board" />);

    expect(screen.getByRole('link', { name: 'links.guest' }).getAttribute('href')).toBe('/guest');
    fireEvent.keyDown(window, { code: 'KeyE' });
    expect(push).toHaveBeenCalledExactlyOnceWith('/guest');
  });

  it('게시판에서 E를 누르면 방명록을 열기 전에 버튼에 초점을 두고, 열린 뒤에는 E를 무시해야 한다', () => {
    const open = vi.fn(() => document.activeElement);
    const { rerender } = render(<PlaceEntrance onOpenGuestbook={open} placeId="board" />);
    const trigger = screen.getByRole('button', { name: 'links.guest' });
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.keyDown(window, { code: 'KeyE', key: 'ㄷ' });
    expect(open).toHaveReturnedWith(trigger);

    rerender(<PlaceEntrance isPaused onOpenGuestbook={open} placeId="board" />);
    fireEvent.keyDown(window, { code: 'KeyE' });
    expect(open).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  it.each(['링크', 'E 키'])(
    '갤러리에 %s로 들어가면 뒤로 갈 마을 기록에 갤러리 앞 위치만 추가해야 한다',
    via => {
      const previous = { key: 'village', idx: 2 };
      window.history.replaceState(previous, '', '/ko?time=night#home');
      render(<PlaceEntrance placeId="gallery" />);
      if (via === 'E 키') fireEvent.keyDown(window, { code: 'KeyE' });
      else fireEvent.click(screen.getByRole('link', { name: 'links.gallery' }));

      expect(window.location.search).toBe('?time=night&at=gallery');
      expect(window.location.hash).toBe('#home');
      expect(window.history.state).toEqual(previous);
    },
  );

  it('갤러리를 새 탭으로 열면 현재 마을 주소는 그대로여야 한다', () => {
    window.history.replaceState(null, '', '/ko');
    render(<PlaceEntrance placeId="gallery" />);
    fireEvent.click(screen.getByRole('link', { name: 'links.gallery' }), { metaKey: true });
    expect(window.location.search).toBe('');
  });

  it('한글 자판이라도, E 자리의 키로 들어가야 한다', () => {
    render(<PlaceEntrance placeId="gallery" />);

    fireEvent.keyDown(window, { code: 'KeyE', key: 'ㄷ' });
    expect(push).toHaveBeenCalledExactlyOnceWith('/gallery', { viewTransition: true });
  });

  it('단축키로 누른 E라면, 페이지를 옮기지 않아야 한다', () => {
    render(<PlaceEntrance placeId="gallery" />);

    fireEvent.keyDown(window, { code: 'KeyE', metaKey: true });
    expect(push).not.toHaveBeenCalled();
  });

  it('메뉴 서랍 안에서 누른 E라면, 뒤의 마을에서 문을 열지 않아야 한다', () => {
    render(
      <>
        <PlaceEntrance placeId="gallery" />
        <div aria-modal="true" role="dialog">
          <button type="button">메뉴</button>
        </div>
      </>,
    );

    fireEvent.keyDown(screen.getByRole('button', { name: '메뉴' }), { code: 'KeyE' });
    expect(push).not.toHaveBeenCalled();
  });

  it('잠긴 아틀리에라면, 잠겨 있다고 알리고 링크도 키도 없어야 한다', () => {
    render(<PlaceEntrance placeId="studio" />);

    fireEvent.keyDown(window, { code: 'KeyE' });
    expect(screen.getByText('locked')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});
