import { fireEvent, render, screen } from '@testing-library/react';
import React, { type ComponentProps } from 'react';

import { PlaceEntrance } from '@/widgets/village/ui/place-entrance';

const push = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ prefetch: _prefetch, ...props }: ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a {...props} />
  ),
  useRouter: () => ({ push }),
}));

describe('PlaceEntrance', () => {
  beforeEach(() => push.mockClear());

  it('작업실 문 앞이라면, 기록과 프로젝트 중 고를 수 있어야 한다', () => {
    render(<PlaceEntrance placeId="studio" />);

    expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([
      '/articles',
      '/project',
    ]);
    fireEvent.keyDown(window, { code: 'KeyR' });
    expect(push).toHaveBeenCalledExactlyOnceWith('/project');
  });

  it('한글 자판이라도, E 자리의 키로 들어가야 한다', () => {
    render(<PlaceEntrance placeId="gallery" />);

    fireEvent.keyDown(window, { code: 'KeyE', key: 'ㄷ' });
    expect(push).toHaveBeenCalledExactlyOnceWith('/gallery');
  });

  it('단축키로 누른 E라면, 페이지를 옮기지 않아야 한다', () => {
    render(<PlaceEntrance placeId="gallery" />);

    fireEvent.keyDown(window, { code: 'KeyE', metaKey: true });
    expect(push).not.toHaveBeenCalled();
  });

  it.each([null, 'lab'] as const)('들어갈 곳이 없다면(%s), 링크도 키도 없어야 한다', placeId => {
    render(<PlaceEntrance placeId={placeId} />);

    fireEvent.keyDown(window, { code: 'KeyE' });
    expect(screen.queryByRole('link')).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});
