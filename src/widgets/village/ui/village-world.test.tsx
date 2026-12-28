import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import type { VillagePlaceId } from '@/widgets/village/model/village-map';
import { VillageWorld } from '@/widgets/village/ui/village-world';

type CanvasProps = {
  input: WalkInputSource;
  onEntrance: (id: VillagePlaceId | null) => void;
  onFirstStep: () => void;
  onReady: () => void;
};

const canvas = vi.hoisted(() => ({ props: null as unknown }));

vi.mock('next/dynamic', () => ({
  default: () => (props: CanvasProps) => {
    canvas.props = props;

    return null;
  },
}));
vi.mock('@/entities/scene/lib/use-scene-bleed', () => ({ useSceneBleed: vi.fn(() => 0) }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/shared/lib/dom/use-scene-webgl-availability', () => ({
  useSceneWebglAvailability: vi.fn(),
}));

/** 마을이 그려진 뒤의 화면을 엽니다. */
const openVillage = () => {
  vi.mocked(useSceneWebglAvailability).mockReturnValue(true);
  render(<VillageWorld canPickTime={false} />);
  const props = canvas.props as CanvasProps;
  act(() => props.onReady());

  return props;
};

describe('VillageWorld', () => {
  it('3D를 쓸 수 없는 기기라면, 안내와 함께 모든 페이지로 가는 링크를 보여줘야 한다', () => {
    vi.mocked(useSceneWebglAvailability).mockReturnValue(false);
    render(<VillageWorld canPickTime={false} />);

    expect(screen.queryByText('unavailable')).not.toBeNull();
    expect(
      screen
        .getAllByRole('link')
        .map(link => link.getAttribute('href'))
        .sort(),
    ).toEqual(['/articles', '/gallery', '/guest', '/project', '/resume']);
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

  it('처음 걸으면, 조작 안내를 걷어야 한다', () => {
    const { onFirstStep } = openVillage();
    const hint = screen.getByText('keyHint').parentElement;
    expect(hint?.dataset.visible).toBe('true');

    act(() => onFirstStep());
    expect(hint?.dataset.visible).toBe('false');
  });

  it('문 앞에 서면 들어가는 링크가 보이고, 떠나면 사라져야 한다', () => {
    const { onEntrance } = openVillage();

    act(() => onEntrance('office'));
    expect(screen.getByRole('link').getAttribute('href')).toBe('/resume');
    act(() => onEntrance(null));
    expect(screen.queryByRole('link')).toBeNull();
  });
});
