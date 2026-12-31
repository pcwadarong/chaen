import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'use-intl';

import { ScenePreferences } from '@/features/change-preferences/ui/scene-preferences';
import { koMessages } from '@/i18n/testing/ko-messages';

const state = vi.hoisted(() => ({ replace: vi.fn(), setTheme: vi.fn() }));

vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/gallery',
  useRouter: () => ({ replace: state.replace }),
}));
vi.mock('react-router', () => ({
  useSearchParams: () => [new URLSearchParams('from=photo')],
}));
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'light', setTheme: state.setTheme, theme: 'light' }),
}));

const renderPreferences = (isCompact = false) =>
  render(
    <IntlProvider locale="ko" messages={koMessages}>
      <ScenePreferences isCompact={isCompact} />
    </IntlProvider>,
  );

describe('ScenePreferences', () => {
  beforeEach(() => vi.clearAllMocks());

  it('다른 언어를 고르면, 보던 주소를 유지한 채 언어만 바꿔야 한다', () => {
    renderPreferences();
    fireEvent.click(screen.getByText('EN'));

    expect(state.replace).toHaveBeenCalledWith('/gallery?from=photo', { locale: 'en' });
  });

  it('지금 쓰는 언어를 다시 고르면, 페이지를 옮기지 않아야 한다', () => {
    renderPreferences();
    fireEvent.click(screen.getByText('KO'));

    expect(state.replace).not.toHaveBeenCalled();
  });

  it('3D 화면의 한 줄 설정에서도, 언어와 테마를 바꿀 수 있어야 한다', () => {
    renderPreferences(true);
    const language = screen.getByRole('combobox', { name: koMessages.Switchers.locale.label });
    expect((language as HTMLSelectElement).value).toBe('ko');
    fireEvent.change(language, { target: { value: 'fr' } });
    expect(state.replace).toHaveBeenCalledWith('/gallery?from=photo', { locale: 'fr' });

    fireEvent.click(screen.getByRole('button', { name: koMessages.Switchers.theme.dark }));
    expect(state.setTheme).toHaveBeenCalledWith('dark');
  });

  it('테마를 고르면, 그 테마로 바꿔야 한다', () => {
    renderPreferences();
    fireEvent.click(screen.getByRole('button', { name: koMessages.Switchers.theme.dark }));

    expect(state.setTheme).toHaveBeenCalledWith('dark');
  });
});
