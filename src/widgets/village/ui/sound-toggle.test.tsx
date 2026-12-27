import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { villageSound } from '@/widgets/village/model/village-sound';
import { SoundToggle } from '@/widgets/village/ui/sound-toggle';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/widgets/village/model/village-sound', () => ({
  villageSound: { isOn: vi.fn(() => false), setOn: vi.fn() },
}));

const getButton = () => screen.getByRole('button', { name: 'sound' });

describe('SoundToggle', () => {
  it('꺼진 채로 시작하고, 누를 때마다 켜고 꺼야 한다', () => {
    render(<SoundToggle />);
    expect(getButton().getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(getButton());
    expect(villageSound.setOn).toHaveBeenLastCalledWith(true);
    expect(getButton().getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(getButton());
    expect(villageSound.setOn).toHaveBeenLastCalledWith(false);
  });

  it('켜 둔 채로 다른 페이지에 다녀오면, 켜진 모습으로 나타나야 한다', () => {
    vi.mocked(villageSound.isOn).mockReturnValueOnce(true);
    render(<SoundToggle />);

    expect(getButton().getAttribute('aria-pressed')).toBe('true');
  });

  it('마우스로 누르면 초점을 놓아, 이어서 누른 스페이스가 점프가 되어야 한다', () => {
    render(<SoundToggle />);

    getButton().focus();
    fireEvent.click(getButton(), { detail: 1 });
    expect(document.activeElement).not.toBe(getButton());

    getButton().focus();
    fireEvent.click(getButton(), { detail: 0 });
    expect(document.activeElement).toBe(getButton());
  });
});
