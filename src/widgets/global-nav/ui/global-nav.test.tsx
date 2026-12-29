import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';

import { GlobalNav } from '@/widgets/global-nav/ui/global-nav';

import '@testing-library/jest-dom/vitest';

const globalNavMockState = vi.hoisted(() => ({
  pathname: '/articles',
  searchParams: new URLSearchParams('q=hello'),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => globalNavMockState.searchParams,
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    children,
    href,
    prefetch: _prefetch,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  usePathname: () => globalNavMockState.pathname,
}));

vi.mock('@/shared/providers', () => ({
  useAuth: () => ({
    isAdmin: false,
  }),
}));

vi.mock('@/features/change-preferences/ui/scene-preferences', () => ({
  ScenePreferences: () => null,
}));

describe('GlobalNav', () => {
  beforeEach(() => {
    globalNavMockState.pathname = '/articles';
    globalNavMockState.searchParams = new URLSearchParams('q=hello');

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockImplementation(() => ({
        addEventListener: vi.fn(),
        matches: false,
        removeEventListener: vi.fn(),
      })),
      writable: true,
    });

    Object.defineProperty(document, 'querySelector', {
      configurable: true,
      value: vi.fn().mockReturnValue(null),
      writable: true,
    });
  });

  it.each([
    ['글로 보던 페이지라면, 글로 보는 홈', '/resume', '', '/?reading=1'],
    ['연구실이라면, 마을 광장', '/project', 'lab=1', '/?at=plaza'],
    ['마을이라면, 마을 광장', '/', '', '/?at=plaza'],
  ])('%s으로 로고가 이어져야 한다', (_, pathname, query, href) => {
    globalNavMockState.pathname = pathname;
    globalNavMockState.searchParams = new URLSearchParams(query);
    render(<GlobalNav />);

    expect(screen.getByRole('link', { name: 'Navigation.brand' })).toHaveAttribute('href', href);
  });

  it('좁은 화면의 창에서 메뉴를 누르면, 창이 닫혀야 한다', () => {
    render(<GlobalNav />);
    fireEvent.click(screen.getByRole('button', { name: /Navigation\.menu/ }));
    const link = within(screen.getByRole('dialog')).getByRole('link', {
      name: 'Navigation.gallery',
    });
    expect(link).toHaveAttribute('href', '/gallery?reading=1');
    fireEvent.click(link);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
