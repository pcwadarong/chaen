import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'use-intl';

import { ScenePreferences } from '@/features/change-preferences/ui/scene-preferences';
import { koMessages } from '@/i18n/testing/ko-messages';

const state = vi.hoisted(() => ({ open: vi.fn(), replace: vi.fn(), setTheme: vi.fn() }));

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

describe('ScenePreferences', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    render(
      <IntlProvider locale="ko" messages={koMessages}>
        <ScenePreferences onCustomize={state.open} />
      </IntlProvider>,
    );
  });

  it('장면 설정에서 캐릭터 편집기를 열 수 있다', () => {
    fireEvent.click(screen.getByRole('button', { name: koMessages.Closet.entry }));
    expect(state.open).toHaveBeenCalledOnce();
  });

  it('다른 언어를 고르면, 보던 주소를 유지한 채 언어만 바꿔야 한다', () => {
    fireEvent.click(screen.getByText('EN'));

    expect(state.replace).toHaveBeenCalledWith('/gallery?from=photo', { locale: 'en' });
  });

  it('지금 쓰는 언어를 다시 고르면, 페이지를 옮기지 않아야 한다', () => {
    fireEvent.click(screen.getByText('KO'));

    expect(state.replace).not.toHaveBeenCalled();
  });

  it('테마를 고르면, 그 테마로 바꿔야 한다', () => {
    fireEvent.click(screen.getByRole('button', { name: koMessages.Switchers.theme.dark }));

    expect(state.setTheme).toHaveBeenCalledWith('dark');
  });
});
