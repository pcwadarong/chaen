/* @vitest-environment jsdom */

import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'use-intl';

import { buildVillageHref } from '@/entities/scene/model/site-menu';
import { koMessages } from '@/i18n/testing/ko-messages';
import { GalleryLobby, type GalleryLobbyHall } from '@/widgets/gallery-room/ui/lobby/gallery-lobby';
import type { LobbyCanvasProps } from '@/widgets/gallery-room/ui/lobby/lobby-canvas';

import '@testing-library/jest-dom/vitest';

const state = vi.hoisted(() => ({
  canvas: null as unknown,
  enterWithTicket: undefined as ((path: string) => void) | undefined,
  isBroken: false,
  isWebglAvailable: true,
  push: vi.fn(),
}));

vi.mock('@/shared/lib/react/client-only', () => ({
  clientOnly: () => (props: unknown) => {
    if (state.isBroken) throw new Error('모델을 받지 못했습니다');
    state.canvas = props;

    return <div data-testid="lobby-canvas" />;
  },
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    prefetch: _prefetch,
    viewTransition: _viewTransition,
    ...props
  }: React.ComponentProps<'a'> & { prefetch?: boolean; viewTransition?: boolean }) => (
    <a href={typeof href === 'string' ? href : '/gallery'} {...props} />
  ),
  useRouter: () => ({ push: state.push }),
}));
vi.mock('@/features/gallery-ticket/ui/ticket-form', () => ({
  TicketForm: ({ onEnter }: { onEnter?: (path: string) => void }) => {
    state.enterWithTicket = onEnter;

    return <form aria-label="입장 코드 폼" />;
  },
}));
vi.mock('@/features/change-preferences/ui/scene-preferences', () => ({
  ScenePreferences: () => null,
}));
vi.mock('@/features/customize-character/ui/character-closet', () => ({
  CharacterCloset: ({ onClose }: { onClose: () => void }) => (
    <button onClick={onClose} type="button">
      꾸미기 닫기
    </button>
  ),
}));
vi.mock('@/entities/scene/lib/use-scene-bleed', () => ({ useSceneBleed: () => 0 }));
vi.mock('@/shared/lib/dom/use-scene-webgl-availability', () => ({
  useSceneWebglAvailability: () => state.isWebglAvailable,
}));
vi.mock('@/shared/lib/dom/use-prefers-reduced-motion', () => ({
  usePrefersReducedMotion: () => true,
}));

/** 캔버스가 마지막으로 받은 값입니다. */
const canvas = () => state.canvas as LobbyCanvasProps;

const HALLS: GalleryLobbyHall[] = [
  { access: 'locked', hallId: 'photo', name: 'Photography' },
  { access: 'open', hallId: 'illustration', name: 'Illustration' },
  { access: 'locked', hallId: 'commission', name: 'Commercial' },
];

const renderLobby = (halls = HALLS) =>
  render(
    <IntlProvider locale="ko" messages={koMessages}>
      <GalleryLobby halls={halls} />
    </IntlProvider>,
  );

const press = (key: string, code = key) => fireEvent.keyDown(window, { code, key });

describe('GalleryLobby', () => {
  beforeEach(() => {
    state.push.mockClear();
    state.isBroken = false;
    state.isWebglAvailable = true;
    window.localStorage.clear();
  });

  it('들어갈 수 없는 관의 문에도, 관 이름을 써야 한다', () => {
    renderLobby();

    expect(canvas().nameOf('commission')).toBe('Commercial');
    expect(canvas().accessOf('commission')).toBe('locked');
  });

  it('관리자가 닫은 관의 문은, 고를 수 없어야 한다', () => {
    renderLobby(
      HALLS.map(hall => (hall.hallId === 'photo' ? { ...hall, access: 'closed' } : hall)),
    );

    expect(canvas().accessOf('photo')).toBe('closed');
    expect(
      canvas().targets.map(target => (target.kind === 'door' ? target.door.hallId : 'booth')),
    ).toEqual(['booth', 'illustration', 'commission']);
  });

  it('열린 문을 누르면, 그 관으로 가면서 불러오는 화면을 바로 보여줘야 한다', () => {
    renderLobby();
    React.act(() => canvas().onReady());
    expect(screen.queryByText('전시관으로 들어가는 중')).not.toBeInTheDocument();

    React.act(() => canvas().onActivate(1));

    expect(state.push).toHaveBeenCalledWith('/gallery/illustration', { viewTransition: true });
    expect(screen.getByText('전시관으로 들어가는 중')).toBeInTheDocument();
  });

  it('잠긴 문을 누르면, 관으로 가지 않고 입장 코드 창을 열어야 한다', () => {
    renderLobby();
    React.act(() => canvas().onActivate(2));

    expect(state.push).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: '입장 코드' })).toBeInTheDocument();
  });

  it('매표소를 누르면, 입장 코드 창을 열어야 한다', () => {
    renderLobby();
    React.act(() => canvas().onActivate(0));

    expect(screen.getByRole('dialog', { name: '입장 코드' })).toBeInTheDocument();
  });

  it.each([
    ['e', 'KeyE'],
    ['Enter', 'Enter'],
  ])('열린 문 앞에 걸어가 %s를 누르면, 그 관으로 가야 한다', (key, code) => {
    renderLobby();
    React.act(() => canvas().onReady());
    press(key, code);
    expect(state.push).not.toHaveBeenCalled();

    React.act(() => canvas().onNearby('illustration'));
    expect(screen.getByRole('button', { name: 'Illustration 전시 보러 가기' })).toBeInTheDocument();
    press(key, code);

    expect(state.push).toHaveBeenCalledWith('/gallery/illustration', { viewTransition: true });
    expect(canvas().isPaused).toBe(true);
  });

  it('잠긴 문 앞에서 버튼을 누르면, 입장 코드 창을 열고 걷기를 멈춰야 한다', () => {
    renderLobby();
    React.act(() => canvas().onReady());
    React.act(() => canvas().onNearby('commission'));
    fireEvent.click(screen.getByRole('button', { name: 'Commercial 입장 코드 넣기' }));

    expect(screen.getByRole('dialog', { name: '입장 코드' })).toBeInTheDocument();
    expect(canvas().isPaused).toBe(true);
    // 코드를 적는 동안의 E는 글자입니다.
    React.act(() => canvas().onNearby('illustration'));
    press('e', 'KeyE');
    expect(state.push).not.toHaveBeenCalled();
  });

  it('잠긴 문 앞의 버튼으로 연 입장 코드 창을 닫으면, 초점이 그 버튼으로 돌아와야 한다', () => {
    renderLobby();
    React.act(() => canvas().onReady());
    React.act(() => canvas().onNearby('commission'));
    const button = screen.getByRole('button', { name: 'Commercial 입장 코드 넣기' });
    button.focus();
    fireEvent.click(button);
    screen.getByRole('button', { name: '닫기' }).focus();
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Commercial 입장 코드 넣기' })).toHaveFocus();
  });

  it.each([
    ['관 하나를 열면, 그 관을', '/ko/gallery/commercial', '?from=commercial'],
    ['관을 여럿 열어 로비로 오면, 아무 관도', '/ko/gallery', ''],
  ])('입장 코드로 %s 주소에 적어야 한다', (_, path, search) => {
    window.history.replaceState(null, '', '/ko/gallery');
    renderLobby();
    React.act(() => canvas().onActivate(0));
    state.enterWithTicket?.(path);

    expect(window.location.search).toBe(search);
  });

  it('관리자가 닫은 문 앞에서는, 닫혔다고 알리고 아무것도 열지 않아야 한다', () => {
    renderLobby(
      HALLS.map(hall => (hall.hallId === 'photo' ? { ...hall, access: 'closed' } : hall)),
    );
    React.act(() => canvas().onReady());
    React.act(() => canvas().onNearby('photo'));

    expect(screen.getByText('지금은 닫혀 있어요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Photography/ })).not.toBeInTheDocument();
    press('e', 'KeyE');
    expect(state.push).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('로비에 바로 들어오면 마을로 나가기 링크는 갤러리 문 앞으로 이어져야 한다', () => {
    renderLobby();
    expect(screen.getByRole('link', { name: '마을로 나가기' })).toHaveAttribute(
      'href',
      buildVillageHref('gallery'),
    );
  });

  it('로비에서 카펫을 밟고 나가면 마을의 갤러리 문 앞으로 가야 한다', () => {
    renderLobby();
    React.act(() => canvas().onReady());
    React.act(() => canvas().onExit());

    expect(state.push).toHaveBeenCalledWith(buildVillageHref('gallery'), { viewTransition: true });
  });

  it('관으로 들어가면, 뒤로 가기로 돌아와도 그 문 앞에 서게 주소에 관을 적어야 한다', () => {
    window.history.replaceState({ key: 'router' }, '', '/ko/gallery?time=morning');
    renderLobby();
    React.act(() => canvas().onActivate(1));

    expect(window.location.search).toBe('?time=morning&from=illustration');
    expect(window.history.state).toEqual({ key: 'router' });
  });

  it('Tab으로 관 링크에 가면, 3D의 그 문을 고른 것으로 보여줘야 한다', () => {
    renderLobby();
    fireEvent.focus(screen.getByRole('link', { name: 'Illustration' }));

    expect(canvas().focusedIndex).toBe(1);
  });

  it('Tab으로 링크에 있으면 다른 문 앞에 서 있어도, Enter와 E는 그 링크의 문을 열어야 한다', () => {
    renderLobby();
    React.act(() => canvas().onReady());
    React.act(() => canvas().onNearby('commission'));
    const link = screen.getByRole('link', { name: 'Illustration' });
    React.act(() => link.focus());
    fireEvent.keyDown(link, { code: 'Enter', key: 'Enter' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Commercial/ })).not.toBeInTheDocument();
    expect(screen.getAllByText(/Illustration · Enter/).length).toBeGreaterThan(0);

    fireEvent.keyDown(link, { code: 'KeyE', key: 'e' });
    expect(state.push).toHaveBeenCalledWith('/gallery/illustration', { viewTransition: true });
  });

  it('꾸미기 중에는 같은 로비에 멈춰 있고 닫으면 그 자리에서 걷기를 재개해야 한다', async () => {
    renderLobby();
    React.act(() => canvas().onReady());
    const lobby = screen.getByTestId('lobby-canvas');
    fireEvent.click(screen.getByRole('button', { name: /설정/ }));
    fireEvent.click(screen.getByRole('button', { name: '캐릭터 꾸미기' }));
    expect(canvas().isPaused).toBe(true);
    expect(canvas().portrait?.live).toBeDefined();
    expect(screen.getByTestId('lobby-canvas')).toBe(lobby);
    expect(screen.queryByRole('button', { name: /설정/ })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: '꾸미기 닫기' }));
    expect(canvas().isPaused).toBe(false);
    expect(canvas().portrait).toBeUndefined();
    expect(screen.getByTestId('lobby-canvas')).toBe(lobby);
  });

  it('설정을 열면 걷기를 멈추고, 닫으면 다시 걸어야 한다', () => {
    renderLobby();
    React.act(() => canvas().onReady());
    fireEvent.click(screen.getByRole('button', { name: /설정/ }));
    expect(canvas().isPaused).toBe(true);

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(canvas().isPaused).toBe(false);
  });

  it.each([
    ['WebGL이 없으면', { isBroken: false, isWebglAvailable: false }],
    ['3D를 그리다 실패하면', { isBroken: true, isWebglAvailable: true }],
  ])('%s, 불러오는 화면과 3D 안내 없이 링크와 코드 버튼만 보여줘야 한다', (_, broken) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    Object.assign(state, broken);
    renderLobby();

    expect(screen.getByRole('link', { name: 'Illustration' })).toHaveAttribute(
      'href',
      '/gallery/illustration',
    );
    expect(screen.getByRole('button', { name: '비공개 작품' })).toBeInTheDocument();
    expect(screen.queryByText(koMessages.Scene.keyHint)).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    // 보이지 않는 문을 Enter로 열지 않습니다.
    press('Enter');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '비공개 작품' }));
    expect(screen.getByRole('dialog', { name: '입장 코드' })).toBeInTheDocument();
    vi.mocked(console.error).mockRestore();
  });
});
