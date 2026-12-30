import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { type AnchorHTMLAttributes, type ReactNode } from 'react';

import { RouterTestWrapper } from '@/shared/lib/test/render-with-router';
import { ToastViewport } from '@/shared/ui/toast/toast';
import { type DeleteDraft, DraftList, useDraftList } from '@/widgets/admin-drafts';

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

/**
 * 화면처럼 목록과 알림을 함께 그립니다.
 */
const Drafts = ({
  items,
  onDeleteDraft,
}: {
  items: Parameters<typeof useDraftList>[0];
  onDeleteDraft?: DeleteDraft;
}) => {
  // 화면이 받는 목록은 다시 그려도 같은 배열입니다.
  const [initialItems] = React.useState(items);
  const drafts = useDraftList(initialItems, onDeleteDraft);

  return (
    <>
      <DraftList
        items={drafts.draftItems}
        onDelete={drafts.deleteDraft}
        pendingDraftId={drafts.pendingDraftId}
      />
      <ToastViewport closeLabel="알림 닫기" items={drafts.toastItems} onClose={drafts.closeToast} />
    </>
  );
};

describe('DraftList', () => {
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

  /**
   * 줄의 삭제를 누릅니다.
   */
  const clickDelete = (title: string) =>
    fireEvent.click(screen.getByRole('button', { name: `${title} 삭제` }));

  it('resume draft가 있을 때, 제목은 resume 전용 편집 화면으로 연결되어야 한다', () => {
    render(
      <Drafts
        items={[
          {
            contentId: null,
            contentType: 'resume',
            id: 'resume-draft-1',
            title: '이력서 초안',
            updatedAt: '2026-03-13T09:00:00.000Z',
          },
        ]}
      />,
      { wrapper: RouterTestWrapper },
    );

    expect(screen.getByRole('link', { name: '이력서 초안' })).toHaveAttribute(
      'href',
      '/admin/resume/edit?draftId=resume-draft-1',
    );
  });

  it('발행된 글을 고치는 draft에만, 새 글과 구분되도록 수정 중 표시가 붙어야 한다', () => {
    render(
      <Drafts
        items={[
          {
            contentId: 'article-1',
            contentType: 'article',
            id: 'draft-edit',
            title: '발행된 글',
            updatedAt: '2026-03-13T09:00:00.000Z',
          },
          {
            contentId: null,
            contentType: 'article',
            id: 'draft-new',
            title: '새 글',
            updatedAt: '2026-03-12T09:00:00.000Z',
          },
        ]}
      />,
      { wrapper: RouterTestWrapper },
    );

    const [editingRow, newRow] = screen.getAllByRole('listitem');

    expect(editingRow).toHaveTextContent('수정 중');
    expect(newRow).not.toHaveTextContent('수정 중');
  });

  it('삭제를 확인하면 server action을 호출하고 현재 목록에서 제거한다', async () => {
    const onDeleteDraft = vi.fn().mockResolvedValue(undefined);

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(
      <Drafts
        items={[
          {
            contentId: null,
            contentType: 'resume',
            id: 'resume-draft-1',
            title: '이력서 초안',
            updatedAt: '2026-03-13T09:00:00.000Z',
          },
        ]}
        onDeleteDraft={onDeleteDraft}
      />,
      { wrapper: RouterTestWrapper },
    );

    clickDelete('이력서 초안');

    await waitFor(() => {
      expect(onDeleteDraft).toHaveBeenCalledWith('resume-draft-1', 'resume');
    });
    await waitFor(() => {
      expect(screen.getByText('임시저장을 삭제했습니다.')).toBeTruthy();
    });
    await waitFor(() => {
      expect(screen.getByText('쓰다 만 글이 없어요')).toBeTruthy();
    });
  });

  it('삭제에 실패하면 토스트로 오류를 보여준다', async () => {
    const onDeleteDraft = vi
      .fn()
      .mockRejectedValue(
        new Error(
          '__EDITOR_ERROR__:draftDeleteFailed:임시저장을 삭제하지 못했습니다. 잠시 후 다시 시도해주세요.',
        ),
      );

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(
      <Drafts
        items={[
          {
            contentId: null,
            contentType: 'article',
            id: 'draft-1',
            title: '글 초안',
            updatedAt: '2026-03-13T09:00:00.000Z',
          },
        ]}
        onDeleteDraft={onDeleteDraft}
      />,
      { wrapper: RouterTestWrapper },
    );

    clickDelete('글 초안');

    expect(
      await screen.findByText('임시저장을 삭제하지 못했습니다. 잠시 후 다시 시도해주세요.'),
    ).toBeTruthy();
  });

  it('삭제 중 상태는 선택한 draft row에만 반영한다', async () => {
    let resolveDelete: ((value: void | PromiseLike<void>) => void) | undefined;
    const onDeleteDraft = vi.fn(
      () =>
        new Promise<void>(resolve => {
          resolveDelete = resolve;
        }),
    );

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(
      <Drafts
        items={[
          {
            contentId: null,
            contentType: 'article',
            id: 'draft-1',
            title: '글 초안 1',
            updatedAt: '2026-03-13T09:00:00.000Z',
          },
          {
            contentId: null,
            contentType: 'project',
            id: 'draft-2',
            title: '글 초안 2',
            updatedAt: '2026-03-13T09:30:00.000Z',
          },
        ]}
        onDeleteDraft={onDeleteDraft}
      />,
      { wrapper: RouterTestWrapper },
    );

    clickDelete('글 초안 1');

    await waitFor(() => {
      expect(screen.getAllByText('삭제하는 중')).toHaveLength(1);
    });
    expect(screen.getByText('삭제하는 중').closest('li')).toHaveTextContent('글 초안 1');

    if (resolveDelete) {
      resolveDelete(undefined);
    }

    await waitFor(() => {
      expect(screen.queryByText('삭제하는 중')).toBeNull();
    });
  });
});
