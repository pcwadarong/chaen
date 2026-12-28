import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { expect, it, vi } from 'vitest';

import { LabTelescope } from '@/widgets/project-lab/ui/lab-telescope';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: { zoom: string }) => values?.zoom ?? key,
}));

it('방향키로 돔과 경통을 움직여도 확대만 하면 관측 각도는 유지되고 Home으로 원래 위치에 돌아와야 한다', () => {
  const onAim = vi.fn();
  render(<LabTelescope onAim={onAim} onClose={vi.fn()} />);
  const frame = screen.getByRole('dialog');
  fireEvent.keyDown(frame, { key: 'ArrowRight' });
  fireEvent.keyDown(frame, { key: 'ArrowUp' });
  const [yaw, pitch] = onAim.mock.calls.at(-1) ?? [];
  expect(yaw).toBeGreaterThan(0);
  expect(pitch).toBeGreaterThan(0);
  const count = onAim.mock.calls.length;
  const zoom = screen.getByRole('button', { name: 'scopeZoomIn' });
  for (let i = 0; i < 5; i++) fireEvent.click(zoom);
  expect(zoom.getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByText('2.6')).toBeTruthy();
  expect(onAim).toHaveBeenCalledTimes(count);
  fireEvent.keyDown(frame, { key: 'Home' });
  expect(onAim).toHaveBeenLastCalledWith(0, 0);
  expect(screen.getByText('1.0')).toBeTruthy();
});
