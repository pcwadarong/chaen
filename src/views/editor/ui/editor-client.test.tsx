import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { EditorClient } from '@/views/editor/ui/editor-client';
import type { EditorCoreProps, PublishPanelProps } from '@/widgets/editor';

import '@testing-library/jest-dom/vitest';

const editorClientMockState = vi.hoisted(() => ({
  editorState: {
    dirty: true,
    slug: 'draft-slug',
    tags: [],
    translations: {
      en: {
        content: '',
        description: '',
        title: '',
      },
      fr: {
        content: '',
        description: '',
        title: '',
      },
      ja: {
        content: '',
        description: '',
        title: '',
      },
      ko: {
        content: '초안 본문',
        description: '',
        title: '초안 제목',
      },
    },
  },
  routerPush: vi.fn(),
}));

vi.mock('@/shared/lib/navigation/use-app-router', () => ({
  useAppRouter: () => ({
    push: editorClientMockState.routerPush,
  }),
}));

vi.mock('@/widgets/editor', async () => {
  const actual = await vi.importActual('@/widgets/editor');

  return {
    ...actual,
    EditorCore: ({ hideAppFrameFooter, onDraftSave, onOpenPublishPanel }: EditorCoreProps) => (
      <div data-hide-app-frame-footer={hideAppFrameFooter ? 'true' : undefined}>
        <button
          onClick={() => onOpenPublishPanel?.(editorClientMockState.editorState)}
          type="button"
        >
          발행하기
        </button>
        <button
          onClick={() => {
            void onDraftSave?.(editorClientMockState.editorState);
          }}
          type="button"
        >
          임시저장
        </button>
      </div>
    ),
    PublishPanel: ({ isOpen, onClose, onSettingsChange, onSubmit }: PublishPanelProps) =>
      isOpen ? (
        <div aria-label="발행 설정" role="dialog">
          <button
            onClick={() =>
              onSettingsChange?.({
                allowComments: true,
                githubUrl: '',
                publishAt: '2026-03-20T01:00:00.000Z',
                slug: 'draft-slug',
                thumbnailUrl: 'https://example.com/thumb.png',
                visibility: 'private',
                websiteUrl: '',
              })
            }
            type="button"
          >
            설정 변경
          </button>
          <button aria-label="발행 설정 닫기" onClick={onClose} type="button">
            닫기
          </button>
          <button
            onClick={() =>
              void onSubmit({
                allowComments: true,
                githubUrl: '',
                publishAt: '2026-03-20T01:00:00.000Z',
                slug: 'draft-slug',
                thumbnailUrl: 'https://example.com/thumb.png',
                visibility: 'private',
                websiteUrl: '',
              })
            }
            type="button"
          >
            발행 제출
          </button>
        </div>
      ) : null,
  };
});

describe('EditorClient', () => {
  beforeEach(() => {
    editorClientMockState.routerPush.mockReset();
  });

  it('발행하기 버튼 클릭 시 publish panel을 연다', async () => {
    render(
      <EditorClient
        availableTags={[]}
        contentType="article"
        initialTranslations={editorClientMockState.editorState.translations}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '발행하기' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: '발행 설정' })).toBeTruthy();
    });
  });

  it('publish panel에서 바꾼 설정을 draft 저장 시 함께 전달한다', async () => {
    const onDraftSave = vi.fn().mockResolvedValue(undefined);

    render(
      <EditorClient
        availableTags={[]}
        contentType="article"
        initialTranslations={editorClientMockState.editorState.translations}
        onDraftSave={onDraftSave}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '발행하기' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: '발행 설정' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: '설정 변경' }));
    fireEvent.click(screen.getByRole('button', { name: '발행 설정 닫기' }));

    fireEvent.click(screen.getByRole('button', { name: '임시저장' }));

    await waitFor(() => {
      expect(onDraftSave).toHaveBeenCalledWith(
        editorClientMockState.editorState,
        {
          allowComments: true,
          githubUrl: '',
          publishAt: '2026-03-20T01:00:00.000Z',
          slug: 'draft-slug',
          thumbnailUrl: 'https://example.com/thumb.png',
          visibility: 'private',
          websiteUrl: '',
        },
        null,
        null,
      );
    });
  });

  it('저장이 겹치면 앞 저장이 끝난 뒤 그 결과(draftId·savedAt)로 다음 저장을 보낸다', async () => {
    let finishFirst: (v: { draftId: string; savedAt: string }) => void = () => {};
    const onDraftSave = vi
      .fn()
      .mockImplementationOnce(() => new Promise(resolve => (finishFirst = resolve)))
      .mockResolvedValueOnce({ draftId: 'draft-1', savedAt: '2026-03-14T10:00:01.000Z' });

    render(
      <EditorClient
        availableTags={[]}
        contentType="article"
        initialTranslations={editorClientMockState.editorState.translations}
        onDraftSave={onDraftSave}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '임시저장' }));
    fireEvent.click(screen.getByRole('button', { name: '임시저장' }));

    await waitFor(() => expect(onDraftSave).toHaveBeenCalledTimes(1));
    finishFirst({ draftId: 'draft-1', savedAt: '2026-03-14T10:00:00.000Z' });

    await waitFor(() => expect(onDraftSave).toHaveBeenCalledTimes(2));
    expect(onDraftSave.mock.calls[1]!.slice(2)).toEqual(['draft-1', '2026-03-14T10:00:00.000Z']);
  });

  it('hideAppFrameFooter를 editor core까지 전달한다', () => {
    const { container } = render(
      <EditorClient
        availableTags={[]}
        contentType="article"
        hideAppFrameFooter
        initialTranslations={editorClientMockState.editorState.translations}
      />,
    );

    expect(container.querySelector('[data-hide-app-frame-footer="true"]')).toBeTruthy();
  });

  it('발행 성공 시 반환된 redirectPath로 이동한다', async () => {
    const onPublishSubmit = vi.fn().mockResolvedValue({
      redirectPath: '/ko/articles/draft-slug',
    });

    render(
      <EditorClient
        availableTags={[]}
        contentType="article"
        initialTranslations={editorClientMockState.editorState.translations}
        onPublishSubmit={onPublishSubmit}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '발행하기' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: '발행 설정' })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: '발행 제출' }));

    await waitFor(() => {
      expect(onPublishSubmit).toHaveBeenCalled();
      expect(editorClientMockState.routerPush).toHaveBeenCalledWith('/ko/articles/draft-slug');
    });
  });
});
