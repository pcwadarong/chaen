import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import React, { type ComponentProps } from 'react';

import { SceneBar } from '@/entities/scene/ui/scene-bar';
import { koMessages } from '@/i18n/testing/ko-messages';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, prefetch: _prefetch, ...props }: ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a href={href} {...props} />
  ),
}));

const renderBar = (back: ComponentProps<typeof SceneBar>['back']) =>
  render(
    <NextIntlClientProvider locale="ko" messages={koMessages}>
      <SceneBar back={back} readingHref="/project" />
    </NextIntlClientProvider>,
  );

describe('SceneBar', () => {
  it('걸어서 떠나는 곳에서도 키보드로 출구 링크에 닿을 수 있어야 한다', () => {
    render(
      <NextIntlClientProvider locale="ko" messages={koMessages}>
        <SceneBar exit={{ href: '/', label: '마을로 나가기' }} readingHref="/resume" />
      </NextIntlClientProvider>,
    );
    const exit = screen.getByRole('link', { name: '마을로 나가기' });
    expect(exit.getAttribute('href')).toBe('/');
    exit.focus();
    expect(document.activeElement).toBe(exit);
  });

  it('다른 장소로 나갈 때는, 갈 곳의 이름이 보여야 한다', () => {
    renderBar({ href: '/', label: '마을' });

    expect(screen.getByRole('link', { name: '마을' }).textContent).toContain('마을');
  });

  it('같은 장소 안에서 물러날 때는, 이름을 화면에 쓰지 않고 읽어 주기만 하며 페이지를 옮기지 않아야 한다', () => {
    const onBack = vi.fn();
    renderBar({ href: '/project?lab=1', label: '연구실', onBack });
    const link = screen.getByRole('link', { name: '연구실' });

    expect(link.textContent).not.toContain('연구실');
    expect(fireEvent.click(link)).toBe(false);
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
