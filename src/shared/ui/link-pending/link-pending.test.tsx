import { render, screen } from '@testing-library/react';
import React from 'react';

import { LinkPendingIcon } from '@/shared/ui/link-pending/link-pending';

const navigation = vi.hoisted(() => ({
  location: undefined as { hash: string; pathname: string; search: string } | undefined,
}));

vi.mock('react-router', async () => ({
  ...(await vi.importActual('react-router')),
  useNavigation: () => navigation,
}));

const links = (
  <>
    {['/admin/articles/new', '/admin/articles/new?draftId=1'].map(href => (
      <LinkPendingIcon href={href} key={href}>
        <svg data-testid={href} />
      </LinkPendingIcon>
    ))}
  </>
);

describe('LinkPendingIcon', () => {
  it('이동 중이 아니면 아이콘을 그대로 보여준다', () => {
    navigation.location = undefined;
    render(links);

    expect(screen.getByTestId('/admin/articles/new')).toBeTruthy();
    expect(document.querySelector('[data-pending]')).toBeNull();
  });

  it('검색 조건까지 같은 링크의 아이콘만 로딩 표시로 바뀐다', () => {
    navigation.location = { hash: '', pathname: '/admin/articles/new', search: '?draftId=1' };
    render(links);

    expect(screen.getByTestId('/admin/articles/new')).toBeTruthy();
    expect(screen.queryByTestId('/admin/articles/new?draftId=1')).toBeNull();
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(1);
  });
});
