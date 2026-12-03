/* @vitest-environment jsdom */

import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import React from 'react';

import { koMessages } from '@/i18n/testing/ko-messages';
import {
  GalleryLobby,
  type GalleryLobbyHall,
} from '@/widgets/gallery-room/ui/baked-lobby/gallery-lobby';
import type { LobbyCanvasProps } from '@/widgets/gallery-room/ui/baked-lobby/lobby-canvas';

import '@testing-library/jest-dom/vitest';

const state = vi.hoisted(() => ({ canvas: null as unknown, push: vi.fn() }));

vi.mock('next/dynamic', () => ({
  default: () => (props: unknown) => {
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
vi.mock('@/shared/lib/dom/use-scene-webgl-availability', () => ({
  useSceneWebglAvailability: () => true,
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
  });

  it('들어갈 수 없는 관의 문도, 번호와 이름을 이름판에 써야 한다', () => {
    renderLobby();

    expect(canvas().labels).toEqual({
      commission: '02 Commercial',
      illustration: '01 Illustration',
      photo: '03 Photography',
    });
  });

  it('관리자가 닫은 관의 문은, 고를 수 없고 막힌 판으로 그려야 한다', () => {
    renderLobby(
      HALLS.map(hall => (hall.hallId === 'photo' ? { ...hall, access: 'closed' } : hall)),
    );

    expect(canvas().closedHallIds).toEqual(['photo']);
    expect(
      canvas().targets.map(target => (target.kind === 'door' ? target.door.hallId : 'booth')),
    ).toEqual(['illustration', 'commission', 'booth']);
  });

  it('열린 문을 누르면, 그 관으로 가면서 불러오는 화면을 바로 보여줘야 한다', () => {
    renderLobby();
    React.act(() => canvas().onReady());
    expect(screen.queryByText('전시관으로 들어가는 중')).not.toBeInTheDocument();

    React.act(() => canvas().onActivate(0));

    expect(state.push).toHaveBeenCalledWith('/gallery/illustration');
    expect(screen.getByText('전시관으로 들어가는 중')).toBeInTheDocument();
  });

  it('닫힌 문을 누르면, 관으로 가지 않고 입장 코드 창을 열어야 한다', () => {
    renderLobby();
    React.act(() => canvas().onActivate(1));

    expect(state.push).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: '입장 코드' })).toBeInTheDocument();
  });

  it('매표소를 누르면, 입장 코드 창을 열어야 한다', () => {
    renderLobby();
    React.act(() => canvas().onActivate(3));

    expect(screen.getByRole('dialog', { name: '입장 코드' })).toBeInTheDocument();
  });

  it('닫힌 문 앞에는 줄을 치도록, 그 문을 들어갈 수 없는 문으로 넘겨야 한다', () => {
    renderLobby();

    expect(
      canvas().targets.flatMap(target =>
        target.kind === 'door' && !target.isOpen ? [target.door.hallId] : [],
      ),
    ).toEqual(['commission', 'photo']);
  });

  it('방향키로 고르면 고른 것을 알려 주고, Enter를 누르면 그것을 써야 한다', () => {
    renderLobby();
    press('ArrowRight');
    expect(canvas().focusedIndex).toBe(0);
    expect(screen.getByText(/01 Illustration · Enter/)).toBeInTheDocument();

    press('ArrowLeft');
    expect(canvas().focusedIndex).toBe(3);
    expect(screen.getByText(/매표소 · Enter/)).toBeInTheDocument();

    press('Enter');
    expect(screen.getByRole('dialog', { name: '입장 코드' })).toBeInTheDocument();
  });

  it('관리자처럼 모든 관이 열려 있으면, 줄을 치는 문이 없어야 한다', () => {
    renderLobby(HALLS.map(hall => ({ ...hall, access: 'open' })));

    expect(canvas().targets.every(target => target.kind === 'booth' || target.isOpen)).toBe(true);
  });

  it('머리의 입장 코드 버튼을 누르면, 입장 코드 창을 열어야 한다', () => {
    renderLobby();
    fireEvent.click(screen.getByRole('button', { name: '입장 코드' }));

    expect(screen.getByRole('dialog', { name: '입장 코드' })).toBeInTheDocument();
  });
});
