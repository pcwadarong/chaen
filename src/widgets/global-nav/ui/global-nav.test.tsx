import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { GlobalNav } from '@/widgets/global-nav/ui/global-nav';

import '@testing-library/jest-dom/vitest';

const globalNavMockState = vi.hoisted(() => ({
  pathname: '/articles',
  searchParams: new URLSearchParams('q=hello'),
}));

const buildNavigationItemsMock = vi.hoisted(() =>
  vi.fn().mockReturnValue([
    { href: '/', label: 'Home' },
    { href: '/articles', label: 'Articles' },
  ]),
);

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

vi.mock('@/widgets/global-nav/ui/build-navigation-items', () => ({
  buildGlobalNavigationItems: buildNavigationItemsMock,
}));

vi.mock('@/widgets/global-nav/ui/global-nav-desktop-content', () => {
  const MockGlobalNavDesktopContent = () => <div>desktop-content</div>;

  return {
    GlobalNavDesktopContent: React.memo(MockGlobalNavDesktopContent),
  };
});

vi.mock('@/widgets/global-nav/ui/global-nav-mobile-menu', () => {
  const MobileMenuBase = ({
    leadingAction,
    onClose,
    onToggle,
  }: {
    leadingAction?: React.ReactNode;
    onClose: () => void;
    onToggle: () => void;
  }) => (
    <div>
      {leadingAction}
      <button onClick={onToggle} type="button">
        menu-toggle
      </button>
      <button onClick={onClose} type="button">
        menu-close
      </button>
    </div>
  );

  return {
    GlobalNavMobileMenu: React.memo(MobileMenuBase),
  };
});

vi.mock('@/features/article-search/ui/article-search-form', () => ({
  ArticleSearchForm: ({ onSubmitComplete }: { onSubmitComplete?: () => void }) => (
    <div>
      <p>search-form</p>
      <button onClick={onSubmitComplete} type="button">
        search-submit-complete
      </button>
    </div>
  ),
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

  it('모바일 검색 overlay를 열고 닫아도 데스크톱 콘텐츠는 계속 렌더링한다', async () => {
    render(<GlobalNav />);

    expect(screen.getByText('desktop-content')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Articles.searchSubmit' }));

    expect(screen.getByText('search-form')).toBeTruthy();
    expect(screen.getByText('desktop-content')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'search-submit-complete' }));

    await waitFor(() => {
      expect(screen.queryByText('search-form')).toBeNull();
    });

    expect(screen.getByText('desktop-content')).toBeTruthy();
  });

  it.each([
    ['홈이라면, 누를 수 없는 로고여야', '/', 0],
    ['다른 페이지라면, 홈으로 가는 링크여야', '/articles', 1],
  ])('%s 한다', (_, pathname, linkCount) => {
    globalNavMockState.pathname = pathname;
    render(<GlobalNav />);

    expect(screen.getByText('Navigation.brand')).toBeTruthy();
    expect(screen.queryAllByRole('link', { name: 'Navigation.brand' })).toHaveLength(linkCount);
  });

  it('글로 보던 페이지에서 로고를 누르면, 글로 보는 홈으로 가야 한다', () => {
    globalNavMockState.pathname = '/resume';
    render(<GlobalNav />);

    expect(screen.getByRole('link', { name: 'Navigation.brand' })).toHaveAttribute(
      'href',
      '/?reading=1',
    );
  });
});
