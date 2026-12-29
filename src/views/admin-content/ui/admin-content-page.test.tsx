/* @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { type AnchorHTMLAttributes, type ReactNode } from 'react';

import { RouterTestWrapper } from '@/shared/lib/test/render-with-router';
import { AdminContentPage } from '@/views/admin-content/ui/admin-content-page';

import '@testing-library/jest-dom/vitest';

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    children,
    href,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { children: ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('AdminContentPage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        disconnect() {}

        observe() {}

        unobserve() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const now = Date.parse('2026-04-01T00:00:00.000Z');
  const articles = [
    {
      id: 'article-1',
      title: '글 1',
      slug: 'article-1',
      visibility: 'public' as const,
      publish_at: '2026-03-20T09:00:00.000Z',
      thumbnail_url: null,
      created_at: '2026-03-18T09:00:00.000Z',
      updated_at: '2026-03-21T09:00:00.000Z',
      view_count: 42,
    },
  ];

  const projects = [
    {
      id: 'project-1',
      title: '프로젝트 1',
      slug: 'project-1',
      visibility: 'public' as const,
      publish_at: '2026-03-20T09:00:00.000Z',
      display_order: 1,
      thumbnail_url: null,
      created_at: '2026-03-18T09:00:00.000Z',
      updated_at: '2026-03-21T09:00:00.000Z',
    },
    {
      id: 'project-2',
      title: '프로젝트 2',
      slug: 'project-2',
      visibility: 'public' as const,
      publish_at: '2026-03-19T09:00:00.000Z',
      display_order: 2,
      thumbnail_url: null,
      created_at: '2026-03-17T09:00:00.000Z',
      updated_at: '2026-03-20T09:00:00.000Z',
    },
  ];

  /**
   * 정렬 모드를 켭니다.
   */
  const startOrdering = () => {
    fireEvent.click(screen.getByRole('button', { name: '순서 바꾸기' }));
  };

  it('프로젝트 탭이 기본 활성 상태일 때, 정렬 모드를 시작하면 저장 액션과 이동 컨트롤이 렌더링되어야 한다', () => {
    render(<AdminContentPage now={now} articles={articles} projects={projects} />, {
      wrapper: RouterTestWrapper,
    });

    expect(screen.getByRole('button', { name: 'Projects' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('프로젝트 1')).toBeTruthy();

    startOrdering();

    expect(screen.getByRole('button', { name: '저장' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '프로젝트 1 아래로 이동' })).toBeTruthy();
  });

  it('정렬 모드에서 순서를 바꾼 뒤 저장하면, 서버 액션은 현재 화면 순서의 프로젝트 id 배열을 받아야 한다', async () => {
    const handleSaveProjectOrder = vi.fn().mockResolvedValue(undefined);

    render(
      <AdminContentPage
        now={now}
        articles={articles}
        onSaveProjectOrder={handleSaveProjectOrder}
        projects={projects}
      />,
      { wrapper: RouterTestWrapper },
    );

    startOrdering();
    fireEvent.click(screen.getByRole('button', { name: '프로젝트 1 아래로 이동' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => {
      expect(handleSaveProjectOrder).toHaveBeenCalledWith(['project-2', 'project-1']);
    });
  });

  it('순서 저장이 실패하면, 정렬 모드에 남아 실패를 알리고 다시 저장할 수 있어야 한다', async () => {
    render(
      <AdminContentPage
        now={now}
        articles={articles}
        onSaveProjectOrder={vi.fn().mockRejectedValue(new Error('failed'))}
        projects={projects}
      />,
      { wrapper: RouterTestWrapper },
    );

    startOrdering();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('순서를 저장하지 못했어요');
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
  });

  describe('저장하지 않은 순서가 있을 때', () => {
    /**
     * 화면에 보이는 프로젝트의 순서입니다.
     */
    const getOrder = () =>
      screen.getAllByText(/^프로젝트 \d$/).map(({ textContent }) => textContent);

    /**
     * 정렬 모드에서 첫 프로젝트를 아래로 옮깁니다.
     */
    const changeOrder = () => {
      render(<AdminContentPage now={now} articles={articles} projects={projects} />, {
        wrapper: RouterTestWrapper,
      });
      startOrdering();
      fireEvent.click(screen.getByRole('button', { name: '프로젝트 1 아래로 이동' }));
    };

    it('탭을 옮기려다 버리지 않겠다고 하면, 옮기지 않고 바꾸던 순서와 정렬 모드를 유지해야 한다', () => {
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
      changeOrder();

      fireEvent.click(screen.getByRole('button', { name: 'Articles' }));

      expect(confirm).toHaveBeenCalledWith('저장하지 않은 순서가 있어요. 버리고 옮길까요?');
      expect(getOrder()).toEqual(['프로젝트 2', '프로젝트 1']);
      expect(screen.getByRole('button', { name: '저장' })).toBeTruthy();
    });

    it('탭을 옮기며 버리겠다고 하면, 돌아왔을 때 저장된 순서가 보여야 한다', () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      changeOrder();

      fireEvent.click(screen.getByRole('button', { name: 'Articles' }));
      fireEvent.click(screen.getByRole('button', { name: 'Projects' }));

      expect(getOrder()).toEqual(['프로젝트 1', '프로젝트 2']);
      expect(screen.getByRole('button', { name: '순서 바꾸기' })).toBeTruthy();
    });

    it('보고 있는 탭을 다시 누르면, 옮기는 것이 아니므로 묻지 않고 순서를 유지해야 한다', () => {
      const confirm = vi.spyOn(window, 'confirm');
      changeOrder();

      fireEvent.click(screen.getByRole('button', { name: 'Projects' }));

      expect(confirm).not.toHaveBeenCalled();
      expect(getOrder()).toEqual(['프로젝트 2', '프로젝트 1']);
    });

    it('옮겼다가 제자리로 되돌려 놓으면, 버릴 것이 없으므로 묻지 않고 탭을 옮겨야 한다', () => {
      const confirm = vi.spyOn(window, 'confirm');
      changeOrder();
      fireEvent.click(screen.getByRole('button', { name: '프로젝트 1 위로 이동' }));

      fireEvent.click(screen.getByRole('button', { name: 'Articles' }));

      expect(confirm).not.toHaveBeenCalled();
      expect(screen.getByText('글 1')).toBeTruthy();
    });

    it('취소하면, 바로 저장된 순서로 돌아가고 이후에는 나갈 때 묻지 않아야 한다', () => {
      const confirm = vi.spyOn(window, 'confirm');
      changeOrder();

      fireEvent.click(screen.getByRole('button', { name: '취소' }));
      fireEvent.click(screen.getByRole('button', { name: 'Articles' }));
      fireEvent.click(screen.getByRole('button', { name: 'Projects' }));

      expect(getOrder()).toEqual(['프로젝트 1', '프로젝트 2']);
      expect(confirm).not.toHaveBeenCalled();
    });
  });

  it('순서를 저장한 뒤 다시 바꾸다 취소하면, 처음이 아니라 저장한 순서로 돌아가야 한다', async () => {
    render(
      <AdminContentPage
        now={now}
        articles={articles}
        onSaveProjectOrder={vi.fn().mockResolvedValue(undefined)}
        projects={projects}
      />,
      { wrapper: RouterTestWrapper },
    );

    startOrdering();
    fireEvent.click(screen.getByRole('button', { name: '프로젝트 1 아래로 이동' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await screen.findByRole('button', { name: '순서 바꾸기' });
    startOrdering();
    fireEvent.click(screen.getByRole('button', { name: '프로젝트 1 위로 이동' }));
    fireEvent.click(screen.getByRole('button', { name: '취소' }));

    expect(screen.getAllByText(/^프로젝트 \d$/).map(node => node.textContent)).toEqual([
      '프로젝트 2',
      '프로젝트 1',
    ]);
  });

  it('공개 상태 변경이 실패하면, 스위치는 원래 상태로 돌아가고 실패를 알려야 한다', async () => {
    render(
      <AdminContentPage
        now={now}
        articles={articles}
        onToggleProjectVisibility={vi.fn().mockRejectedValue(new Error('failed'))}
        projects={projects}
      />,
      { wrapper: RouterTestWrapper },
    );

    fireEvent.click(screen.getByRole('switch', { name: '프로젝트 1 공개' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('공개 상태를 바꾸지 못해');
    expect(screen.getByRole('switch', { name: '프로젝트 1 공개' })).toBeChecked();
  });

  it('공개된 글일 때, 제목은 공개된 원본으로 가고 연필은 고치는 화면으로 가야 한다', () => {
    render(<AdminContentPage now={now} articles={articles} projects={[]} />, {
      wrapper: RouterTestWrapper,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Articles' }));

    expect(screen.getByText('조회 42')).toBeTruthy();
    expect(screen.getByRole('link', { name: '글 1' })).toHaveAttribute(
      'href',
      '/ko/articles/article-1',
    );
    expect(screen.getByRole('link', { name: '글 1 수정' })).toHaveAttribute(
      'href',
      '/admin/articles/article-1/edit',
    );
  });

  it('비공개 글일 때, 열 수 없는 원본 대신 글자만 보이고 고치는 화면으로는 갈 수 있어야 한다', () => {
    render(
      <AdminContentPage
        now={now}
        articles={[{ ...articles[0], visibility: 'private' as const }]}
        projects={[]}
      />,
      { wrapper: RouterTestWrapper },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Articles' }));

    expect(screen.getByText('글 1')).toBeTruthy();
    expect(screen.queryByRole('link', { name: '글 1' })).toBeNull();
    expect(screen.getByRole('link', { name: '글 1 수정' })).toBeTruthy();
  });
});
