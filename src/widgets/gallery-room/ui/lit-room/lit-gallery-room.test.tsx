/* @vitest-environment jsdom */

import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'use-intl';

import { buildGalleryReturnHref } from '@/entities/gallery/model/halls';
import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { koMessages } from '@/i18n/testing/ko-messages';
import type { RoomControlsProps } from '@/widgets/gallery-room/model/room-controls';
import type { NearbySubject } from '@/widgets/gallery-room/model/room-walk';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';
import { ILLUSTRATION_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/illustration-room-spec';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';
import { LitGalleryRoom } from '@/widgets/gallery-room/ui/lit-room/lit-gallery-room';

import '@testing-library/jest-dom/vitest';

const canvasState = vi.hoisted(() => ({
  props: null as unknown,
  shouldFail: false,
}));
const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('@/shared/lib/react/client-only', () => ({
  clientOnly: () => (props: unknown) => {
    if (canvasState.shouldFail) throw new Error('파일을 받지 못했습니다.');
    canvasState.props = props;

    return <div data-testid="room-canvas" />;
  },
}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => router,
  Link: ({
    href,
    prefetch: _prefetch,
    ...props
  }: React.ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a href={typeof href === 'string' ? href : '/lofi'} {...props} />
  ),
}));
vi.mock('@/features/change-preferences/ui/scene-preferences', () => ({
  ScenePreferences: ({ onCustomize }: { onCustomize: () => void }) => (
    <button onClick={onCustomize} type="button">
      꾸미기
    </button>
  ),
}));
vi.mock('@/features/customize-character/ui/character-closet', () => ({
  CharacterCloset: ({ onClose }: { onClose: () => void }) => (
    <button onClick={onClose} type="button">
      꾸미기 닫기
    </button>
  ),
}));
vi.mock('@/shared/lib/dom/use-scene-webgl-availability', () => ({
  useSceneWebglAvailability: () => true,
}));
vi.mock('@/shared/lib/dom/use-prefers-reduced-motion', () => ({
  usePrefersReducedMotion: () => true,
}));

/**
 * 캔버스가 마지막으로 받은 값입니다.
 */
const canvas = () =>
  canvasState.props as RoomControlsProps & {
    onExit: () => void;
    onNearby: (subject: NearbySubject) => void;
    onReady: () => void;
  };

const createItems = (count: number): GalleryRoomItem[] =>
  Array.from({ length: count }, (_, index) => ({
    aspect: 1,
    description: '',
    fullSrc: `/full/${index}`,
    id: String(index),
    period: '',
    slotId: COMMERCIAL_ROOM_SPEC.slots[index]?.id ?? null,
    title: `작품 제목 ${index + 1}`,
    thumbSrc: `/thumb/${index}`,
    wallSrc: `/wall/${index}`,
  }));

const renderRoom = (count = 3) =>
  render(
    <IntlProvider locale="ko" messages={koMessages}>
      <LitGalleryRoom spec={COMMERCIAL_ROOM_SPEC} items={createItems(count)} name="Commercial" />
    </IntlProvider>,
  );

const press = (key: string) => fireEvent.keyDown(window, { code: key, key });
const select = (index: number) => React.act(() => canvas().onSelect(index));

/** 방이 다 그려진 뒤 캐릭터가 그 앞에 섭니다. */
const standBy = (subject: NearbySubject) =>
  React.act(() => {
    canvas().onReady();
    canvas().onNearby(subject);
  });

describe('LitGalleryRoom', () => {
  beforeEach(() => {
    canvasState.shouldFail = false;
    router.push.mockClear();
  });

  it('작품 앞에서 꾸미기를 열면 전시실 캐릭터를 편집하고 닫으면 같은 작품 앞으로 돌아와야 한다', async () => {
    renderRoom();
    React.act(() => canvas().onReady());
    select(1);
    fireEvent.click(screen.getByRole('button', { name: /설정/ }));
    fireEvent.click(screen.getByRole('button', { name: '꾸미기' }));
    expect(canvas().isPaused).toBe(true);
    expect(canvas().portrait?.live).toBeDefined();
    fireEvent.click(await screen.findByRole('button', { name: '꾸미기 닫기' }));
    expect(canvas().portrait).toBeUndefined();
    expect(canvas().isPaused).toBe(false);
    expect(canvas().activeIndex).toBe(1);
  });

  it('멀리 있는 작품을 고르면, 감상 화면을 열지 않고 그 앞으로만 가야 한다', () => {
    renderRoom();
    select(1);

    expect(screen.getByText(/^2 \/ 3 · 작품 제목 2/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('앞에 선 작품을 다시 고르면, 감상 화면을 열어야 한다', () => {
    renderRoom();
    select(1);
    select(1);

    expect(screen.getByRole('dialog', { name: '작품 제목 2' })).toBeInTheDocument();
  });

  it('감상 화면에서 Escape를 누르면, 감상 화면만 닫고 작품 앞에 남아야 한다', () => {
    renderRoom();
    select(1);
    select(1);
    press('Escape');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(canvas().activeIndex).toBe(1);
  });

  it('작품 앞에서 Escape를 누르면, 방 전체로 물러나야 한다', () => {
    renderRoom();
    select(1);
    press('Escape');

    expect(canvas().activeIndex).toBe(-1);
  });

  it('방 전체를 볼 때 오른쪽 화살표를 누르면, 걷는 키이므로 작품을 고르지 않아야 한다', () => {
    renderRoom();
    press('ArrowRight');

    expect(canvas().activeIndex).toBe(-1);
  });

  it.each(['KeyE', 'Enter'])(
    '그림 앞에 서서 %s를 누르면, 첫 작품이 아니라 그 그림 앞으로 가야 한다',
    code => {
      renderRoom();
      standBy(2);
      fireEvent.keyDown(window, { code, key: code === 'Enter' ? 'Enter' : 'ㄷ' });

      expect(canvas().activeIndex).toBe(2);
    },
  );

  it('그림 앞에 서면 제목이 적힌 버튼이 나타나고, 누르면 다가가야 한다', () => {
    renderRoom();
    standBy(1);
    fireEvent.click(screen.getByRole('button', { name: /작품 제목 2/ }));

    expect(canvas().activeIndex).toBe(1);
    expect(screen.queryByRole('button', { name: '작품 제목 2 작품 보기' })).not.toBeInTheDocument();
  });

  it('피규어 앞에서 E를 누르면, 피규어로 다가가야 한다', () => {
    renderRoom();
    standBy('figure');
    press('KeyE');

    expect(canvas().isFigureFocused).toBe(true);
  });

  it('앞에 아무것도 없을 때 E를 누르면, 아무 데도 가지 않아야 한다', () => {
    renderRoom();
    standBy(null);
    press('KeyE');

    expect(canvas().activeIndex).toBe(-1);
  });

  it('작품 앞에서 E를 다시 누르면, 감상 화면을 열어야 한다', () => {
    renderRoom();
    standBy(1);
    press('KeyE');
    press('KeyE');

    expect(screen.getByRole('dialog', { name: '작품 제목 2' })).toBeInTheDocument();
  });

  it('작품 앞에서 크게 보기를 누르면, 감상 화면을 열어야 한다', () => {
    renderRoom();
    select(1);
    fireEvent.click(screen.getByRole('button', { name: '작품 제목 2 크게 보기' }));

    expect(screen.getByRole('dialog', { name: '작품 제목 2' })).toBeInTheDocument();
  });

  it('빈 액자 앞이면, 크게 보기 버튼이 없어야 한다', () => {
    renderRoom();
    select(15);

    expect(screen.queryByRole('button', { name: /크게 보기/ })).not.toBeInTheDocument();
  });

  it('작품 앞에서 오른쪽 화살표를 누르면, 다음 작품으로 가야 한다', () => {
    renderRoom();
    select(0);
    press('ArrowRight');

    expect(canvas().activeIndex).toBe(1);
  });

  it('벽에 걸리지 않은 작품을 감상하다 닫으면, 방 전체로 돌아가야 한다', () => {
    renderRoom(30);
    select(20);
    select(20);
    press('ArrowRight');
    expect(screen.getByRole('dialog', { name: '작품 제목 22' })).toBeInTheDocument();

    press('Escape');
    expect(canvas().activeIndex).toBe(-1);
  });

  it('작품 앞에서 피규어를 고르면, 작품을 떠나 피규어 앞으로 가야 한다', () => {
    renderRoom();
    select(1);
    React.act(() => canvas().onSelectFigure());

    expect(canvas().activeIndex).toBe(-1);
    expect(canvas().isFigureFocused).toBe(true);
  });

  it('피규어 앞에서 Escape를 누르면, 로비가 아니라 방 전체로 물러나야 한다', () => {
    renderRoom();
    press('KeyF');
    expect(canvas().isFigureFocused).toBe(true);
    expect(screen.getByRole('button', { name: '전체 보기' })).toBeInTheDocument();

    press('Escape');
    expect(canvas().isFigureFocused).toBe(false);
  });

  it('피규어 앞에서 Enter를 누르면, 작품으로 튀지 않고 그대로 있어야 한다', () => {
    renderRoom();
    press('KeyF');
    press('Enter');

    expect(canvas().activeIndex).toBe(-1);
    expect(canvas().isFigureFocused).toBe(true);
  });

  it('피규어 앞에서 그림을 고르면, 피규어를 떠나 그 그림 앞으로 가야 한다', () => {
    renderRoom();
    press('KeyF');
    select(2);

    expect(canvas().activeIndex).toBe(2);
    expect(canvas().isFigureFocused).toBe(false);
  });

  it('조명을 누르면, 그 조명만 꺼져야 한다', () => {
    renderRoom();
    React.act(() => canvas().onToggleLamp('stand'));

    expect(canvas().lamps).toEqual({ shelf: true, stand: false });
  });

  it('L을 누르면, 켜진 조명이 하나라도 있을 때 모두 끄고 다시 누르면 모두 켜야 한다', () => {
    renderRoom();
    press('KeyL');
    expect(canvas().lamps).toEqual({ shelf: false, stand: false });

    press('KeyL');
    expect(canvas().lamps).toEqual({ shelf: true, stand: true });
  });

  it('사진관에서 스탠드를 끈 뒤 L을 누르면, 필름 빛과 무관하게 스탠드가 다시 켜져야 한다', () => {
    render(
      <IntlProvider locale="ko" messages={koMessages}>
        <LitGalleryRoom items={createItems(3)} name="Photography" spec={PHOTO_ROOM_SPEC} />
      </IntlProvider>,
    );
    React.act(() => canvas().onToggleLamp('stand'));
    press('KeyL');

    expect(canvas().lamps.stand).toBe(true);
  });

  it('Enter를 길게 눌러 키가 반복되면, 작품 앞까지만 가고 감상 화면은 열지 않아야 한다', () => {
    renderRoom();
    press('Enter');
    fireEvent.keyDown(window, { code: 'Enter', key: 'Enter', repeat: true });

    expect(canvas().activeIndex).toBe(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('빈 액자를 고르면, 그 앞으로 가되 다시 골라도 감상 화면을 열지 않아야 한다', () => {
    renderRoom();
    select(15);
    expect(screen.getAllByText('비어 있는 액자')).not.toHaveLength(0);

    select(15);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(canvas().activeIndex).toBe(-1);
  });

  it('작품 앞에서 되돌아가기를 누르면, 로비로 나가지 않고 방 전체로 물러나야 한다', () => {
    renderRoom();
    select(1);
    fireEvent.click(screen.getByRole('button', { name: '전체 보기' }));

    expect(canvas().activeIndex).toBe(-1);
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: '로비로 나가기' })).toBeInTheDocument();
  });

  it('문간으로 걸어 나가면, 걷기를 멈추고 나온 문 앞으로 가야 한다', () => {
    renderRoom();
    React.act(() => canvas().onReady());
    React.act(() => canvas().onExit());

    expect(router.push).toHaveBeenCalledWith(buildGalleryReturnHref(COMMERCIAL_ROOM_SPEC.hall));
    expect(canvas().isPaused).toBe(true);
  });

  it('초점이 링크에 없을 때 Enter를 누르면, 첫 작품 앞으로 간 뒤 감상 화면을 열어야 한다', () => {
    renderRoom();
    press('Enter');
    expect(canvas().activeIndex).toBe(0);

    press('Enter');
    expect(screen.getByRole('dialog', { name: '작품 제목 1' })).toBeInTheDocument();
  });

  it('빈 액자를 고르면, 벽에 걸리지 않은 다른 작품의 제목을 띄우지 않아야 한다', () => {
    // 첫 자리만 걸고 나머지 둘은 벽 밖에 둡니다. 두 번째 자리는 빈 액자입니다.
    const items = createItems(3).map((item, index) => ({
      ...item,
      slotId: index === 0 ? item.slotId : null,
    }));
    render(
      <IntlProvider locale="ko" messages={koMessages}>
        <LitGalleryRoom spec={COMMERCIAL_ROOM_SPEC} items={items} name="Commercial" />
      </IntlProvider>,
    );
    select(1);

    expect(screen.getAllByText('비어 있는 액자')).not.toHaveLength(0);
    expect(screen.queryByText(/작품 제목 2/)).not.toBeInTheDocument();
  });

  it('걸린 작품 없이 벽 밖에만 작품이 있으면, Enter로 감상 화면을 열어야 한다', () => {
    const items = createItems(2).map(item => ({ ...item, slotId: null }));
    render(
      <IntlProvider locale="ko" messages={koMessages}>
        <LitGalleryRoom spec={COMMERCIAL_ROOM_SPEC} items={items} name="Commercial" />
      </IntlProvider>,
    );
    press('Enter');

    expect(screen.getByRole('dialog', { name: '작품 제목 1' })).toBeInTheDocument();
  });

  it('작품이 없으면, 준비 중이라고 알려야 한다', () => {
    renderRoom(0);

    expect(screen.getAllByText('전시 준비 중')).not.toHaveLength(0);
  });

  it('방을 그리지 못하면, 같은 작품을 글 목록으로 보여줘야 한다', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    canvasState.shouldFail = true;
    renderRoom();

    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByRole('link', { name: '로비' })).toBeInTheDocument();
  });

  it('피규어가 없는 방에서 F를 누르면, 아무 데도 가지 않아야 한다', () => {
    render(
      <IntlProvider locale="ko" messages={koMessages}>
        <LitGalleryRoom items={createItems(3)} name="Illustration" spec={ILLUSTRATION_ROOM_SPEC} />
      </IntlProvider>,
    );
    press('KeyF');

    expect(canvas().isFigureFocused).toBe(false);
  });
});
