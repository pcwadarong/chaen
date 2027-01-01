import { render, renderHook, screen } from '@testing-library/react';
import React, { type ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { IntlProvider } from 'use-intl';

import { Link, usePathname, useRouter } from '@/i18n/navigation';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock('react-router', async () => ({
  ...(await vi.importActual('react-router')),
  useNavigate: () => navigate,
}));

const createApp = (entry: string) => {
  const slot: { children: ReactNode } = { children: null };
  const router = createMemoryRouter([{ element: <Slot slot={slot} />, path: '*' }], {
    initialEntries: [entry],
  });
  const Wrapper = ({ children }: { children: ReactNode }) => {
    slot.children = children;

    return (
      <IntlProvider locale="ko" messages={{}}>
        <RouterProvider router={router} />
      </IntlProvider>
    );
  };

  return { Wrapper };
};

const Slot = ({ slot }: { slot: { children: ReactNode } }) => <>{slot.children}</>;

describe('i18n navigation', () => {
  it('Link는 지금 언어를 붙이고, locale을 주면 그 언어를 붙인다', () => {
    const { Wrapper } = createApp('/ko');
    render(
      <>
        <Link href="/">홈</Link>
        <Link href="/?reading=1">읽기</Link>
        <Link href={{ pathname: '/gallery', query: { reading: '1' } }}>갤러리</Link>
        <Link href="/articles" locale="en">
          영어 글
        </Link>
      </>,
      { wrapper: Wrapper },
    );
    const hrefOf = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

    expect(hrefOf('홈')).toBe('/ko');
    expect(hrefOf('읽기')).toBe('/ko?reading=1');
    expect(hrefOf('갤러리')).toBe('/ko/gallery?reading=1');
    expect(hrefOf('영어 글')).toBe('/en/articles');
  });

  it('usePathname은 언어를 뺀 주소를 돌려준다', () => {
    const { Wrapper } = createApp('/ja/articles/hello');
    const { result } = renderHook(() => usePathname(), { wrapper: Wrapper });

    expect(result.current).toBe('/articles/hello');
  });

  it('useRouter는 고른 언어를 붙이고 스크롤 유지와 화면 전환 옵션을 넘겨야 한다', () => {
    const { Wrapper } = createApp('/ko/articles');
    const { result } = renderHook(() => useRouter(), { wrapper: Wrapper });

    result.current.replace('/articles?q=a', { locale: 'fr', scroll: false });
    result.current.push(
      { pathname: '/gallery', query: { from: 'photo' } },
      { viewTransition: true },
    );

    expect(navigate.mock.calls).toEqual([
      ['/fr/articles?q=a', { preventScrollReset: true, replace: true }],
      [
        '/ko/gallery?from=photo',
        { preventScrollReset: false, replace: false, viewTransition: true },
      ],
    ]);
  });
});
