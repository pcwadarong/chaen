/* @vitest-environment jsdom */

import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import React from 'react';

import { koMessages } from '@/i18n/testing/ko-messages';
import { GalleryLobby, type GalleryLobbyHall } from '@/widgets/gallery-room/ui/lobby/gallery-lobby';
import type { LobbyCanvasProps } from '@/widgets/gallery-room/ui/lobby/lobby-canvas';

import '@testing-library/jest-dom/vitest';

const state = vi.hoisted(() => ({
  canvas: null as unknown,
  isBroken: false,
  isWebglAvailable: true,
  push: vi.fn(),
}));

vi.mock('next/dynamic', () => ({
  default: () => (props: unknown) => {
    if (state.isBroken) throw new Error('모델을 받지 못했습니다');
    state.canvas = props;

    return <div data-testid="lobby-canvas" />;
  },
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    prefetch: _prefetch,
    ...props
  }: React.ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a href={typeof href === 'string' ? href : '/gallery'} {...props} />
  ),
  useRouter: () => ({ push: state.push }),
}));
vi.mock('@/features/gallery-ticket/ui/ticket-form', () => ({
  TicketForm: () => <form aria-label="입장 코드 폼" />,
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
    <NextIntlClientProvider locale="ko" messages={koMessages}>
      <GalleryLobby halls={halls} />
    </NextIntlClientProvider>,
  );

const press = (key: string) => fireEvent.keyDown(window, { key });

describe('GalleryLobby', () => {
  beforeEach(() => {
    state.push.mockClear();
    state.isBroken = false;
    state.isWebglAvailable = true;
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

    expect(state.push).toHaveBeenCalledWith('/gallery/illustration');
    expect(screen.getByText('전시관으로 들어가는 중')).toBeInTheDocument();
  });

  it('닫힌 문을 누르면, 관으로 가지 않고 입장 코드 창을 열어야 한다', () => {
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

  it('방향키로 고르면 고른 것을 알려 주고, Enter를 누르면 그것을 써야 한다', () => {
    renderLobby();
    press('ArrowRight');
    expect(canvas().focusedIndex).toBe(0);
    expect(screen.getByText(/매표소 · Enter/)).toBeInTheDocument();

    press('ArrowRight');
    expect(canvas().focusedIndex).toBe(1);
    expect(screen.getByText(/Illustration · Enter/)).toBeInTheDocument();

    press('Enter');
    expect(state.push).toHaveBeenCalledWith('/gallery/illustration');
  });

  it('Tab으로 관 링크에 가면, 3D의 그 문을 고른 것으로 보여줘야 한다', () => {
    renderLobby();
    fireEvent.focus(screen.getByRole('link', { name: 'Illustration' }));

    expect(canvas().focusedIndex).toBe(1);
  });

  it('Tab으로 링크에 간 뒤 방향키를 눌러도, Enter로 열리는 그 문을 고른 채로 있어야 한다', () => {
    renderLobby();
    const link = screen.getByRole('link', { name: 'Illustration' });
    React.act(() => link.focus());
    fireEvent.keyDown(link, { key: 'ArrowRight' });

    expect(canvas().focusedIndex).toBe(1);
    expect(screen.getByText(/Illustration · Enter/)).toBeInTheDocument();
  });

  it('머리의 입장 코드 버튼을 누르면, 입장 코드 창을 열어야 한다', () => {
    renderLobby();
    fireEvent.click(screen.getByRole('button', { name: '입장 코드' }));

    expect(screen.getByRole('dialog', { name: '입장 코드' })).toBeInTheDocument();
  });

  it.each([
    ['WebGL이 없으면', { isBroken: false, isWebglAvailable: false }],
    ['3D를 그리다 실패하면', { isBroken: true, isWebglAvailable: true }],
  ])('%s, 불러오는 화면과 3D 안내 없이 링크와 폼만 보여줘야 한다', (_, broken) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    Object.assign(state, broken);
    renderLobby();

    expect(screen.getByRole('link', { name: 'Illustration' })).toHaveAttribute(
      'href',
      '/gallery/illustration',
    );
    expect(screen.getByRole('form', { name: '입장 코드 폼' })).toBeInTheDocument();
    expect(screen.queryByText(koMessages.Gallery.lobbyHint)).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    // 보이지 않는 문을 방향키와 Enter로 열지 않습니다.
    press('ArrowRight');
    press('Enter');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    vi.mocked(console.error).mockRestore();
  });
});
