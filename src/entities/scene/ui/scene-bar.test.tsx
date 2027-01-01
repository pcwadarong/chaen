import { fireEvent, render, screen } from '@testing-library/react';
import React, { type ComponentProps } from 'react';
import { IntlProvider } from 'use-intl';

import { SceneBar } from '@/entities/scene/ui/scene-bar';
import { koMessages } from '@/i18n/testing/ko-messages';

import '@testing-library/jest-dom/vitest';

const renderMenuLink = vi.fn();

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    prefetch: _prefetch,
    viewTransition: _viewTransition,
    ...props
  }: ComponentProps<'a'> & { prefetch?: boolean; viewTransition?: boolean }) => {
    if (href?.startsWith('/?at=')) renderMenuLink(href);

    return <a href={href} {...props} />;
  },
}));

const bar = (props: Partial<ComponentProps<typeof SceneBar>>) => (
  <IntlProvider locale="ko" messages={koMessages}>
    <SceneBar readingHref="/project" {...props} />
  </IntlProvider>
);
const renderBar = (props: Partial<ComponentProps<typeof SceneBar>>) => render(bar(props));
const exit = { href: '/', label: '마을로 나가기' };

describe('SceneBar', () => {
  it('걸어서 나가는 장소라면, 걷지 않는 사람도 쓸 수 있게 나가는 링크가 있어야 한다', () => {
    renderBar({ exit });

    expect(screen.getByRole('link', { name: '마을로 나가기' })).toHaveAttribute('href', '/');
  });

  it('가까이 들여다보는 중이면, 이름을 화면에 쓰지 않는 물러나기 버튼만 있어야 한다', () => {
    const onBack = vi.fn();
    renderBar({ back: { label: '연구실', onBack }, exit });
    const button = screen.getByRole('button', { name: '연구실' });
    fireEvent.click(button);

    expect(button.textContent).not.toContain('연구실');
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link', { name: '마을로 나가기' })).not.toBeInTheDocument();
  });

  it('물러나기 버튼만 바뀌면 건물 메뉴를 다시 그리지 않고, 3D를 벗어나면 글 링크를 보여야 한다', () => {
    const { rerender } = render(bar({ exit }));
    expect(renderMenuLink).toHaveBeenCalled();
    renderMenuLink.mockClear();

    rerender(bar({ back: { label: '연구실', onBack: vi.fn() } }));

    expect(renderMenuLink).not.toHaveBeenCalled();
    rerender(bar({ isSceneless: true }));
    expect(screen.getByRole('link', { name: '갤러리' })).toHaveAttribute(
      'href',
      '/gallery?reading=1',
    );
  });

  it('메뉴를 누르면, 마을의 그 건물 앞으로 가야 한다', () => {
    renderBar({ exit });

    expect(screen.getByRole('link', { name: '이력' })).toHaveAttribute(
      'href',
      '/?at=office&from=resume',
    );
    expect(screen.getByRole('link', { name: '기록' })).toHaveAttribute(
      'href',
      '/?at=lab&from=articles',
    );
  });

  it('3D를 그리지 못했다면, 나가는 링크 없이 메뉴가 글 화면으로 이어져야 한다', () => {
    renderBar({ exit, isSceneless: true });

    expect(screen.queryByRole('link', { name: '마을로 나가기' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '갤러리' })).toHaveAttribute(
      'href',
      '/gallery?reading=1',
    );
  });
});
