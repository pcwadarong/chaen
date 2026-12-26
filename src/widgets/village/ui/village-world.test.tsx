import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import type { VillageInput } from '@/widgets/village/model/village-input';
import { VillageWorld } from '@/widgets/village/ui/village-world';

type CanvasProps = { input: VillageInput; onFirstStep: () => void; onReady: () => void };

const canvas = vi.hoisted(() => ({ props: null as unknown }));

vi.mock('next/dynamic', () => ({
  default: () => (props: CanvasProps) => {
    canvas.props = props;

    return null;
  },
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/shared/lib/dom/use-scene-webgl-availability', () => ({
  useSceneWebglAvailability: vi.fn(),
}));

/** 마을이 그려진 뒤의 화면을 엽니다. */
const openVillage = () => {
  vi.mocked(useSceneWebglAvailability).mockReturnValue(true);
  render(<VillageWorld />);
  const props = canvas.props as CanvasProps;
  act(() => props.onReady());

  return props;
};

describe('VillageWorld', () => {
  it('3D를 쓸 수 없는 기기라면, 빈 화면 대신 안내를 보여줘야 한다', () => {
    vi.mocked(useSceneWebglAvailability).mockReturnValue(false);
    render(<VillageWorld />);

    expect(screen.queryByText('unavailable')).not.toBeNull();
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
});
