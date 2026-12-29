import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';

import { viewportMediaQuery } from '@/shared/config/responsive';
import { RouterTestWrapper } from '@/shared/lib/test/render-with-router';
import { EditorCore } from '@/widgets/editor';

import '@testing-library/jest-dom/vitest';

vi.mock('@/features/edit-markdown-adapter/model/use-markdown-editor-adapters', () => ({
  useMarkdownEditorAdapters: () => ({}),
}));

type MatchMediaController = {
  setMatches: (matches: boolean) => void;
};

const originalScrollToDescriptor = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'scrollTo',
);

/**
 * 모바일 media query를 제어할 수 있는 간단한 테스트용 matchMedia mock입니다.
 */
const installMatchMediaMock = (initialMatches: boolean): MatchMediaController => {
  let matches = initialMatches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();

  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation(() => ({
      addEventListener: (_eventName: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.add(listener);
      },
      get matches() {
        return matches;
      },
      media: viewportMediaQuery.tabletDown,
      removeEventListener: (_eventName: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.delete(listener);
      },
    })),
  );

  return {
    setMatches: nextMatches => {
      matches = nextMatches;
      listeners.forEach(listener =>
        listener({
          matches: nextMatches,
          media: viewportMediaQuery.tabletDown,
        } as MediaQueryListEvent),
      );
    },
  };
};

/**
 * 현재 locale tabpanel 안의 제목 input을 가져옵니다.
 */
const getTitleInput = (localeLabel: 'EN' | 'FR' | 'JA' | 'KO') =>
  within(screen.getByRole('tabpanel', { name: localeLabel })).getByRole('textbox', {
    name: '제목',
  });

const availableTags = [
  { id: 'tag-1', label: '리액트', slug: 'react' },
  { id: 'tag-2', label: '넥스트', slug: 'nextjs' },
];
const EDITOR_CORE_TEST_TIMEOUT_MS = 20_000;

/**
 * 공용 EditorCore를 테스트 기본값과 함께 렌더링합니다.
 */
const renderEditorCore = (options?: {
  backHref?: string;
  initialTranslations?: React.ComponentProps<typeof EditorCore>['initialTranslations'];
  initialSavedAt?: string | null;
  onDirectPublish?: React.ComponentProps<typeof EditorCore>['onDirectPublish'];
  onDraftSave?: (
    state: Parameters<NonNullable<React.ComponentProps<typeof EditorCore>['onDraftSave']>>[0],
  ) => Promise<void>;
  onOpenPublishPanel?: React.ComponentProps<typeof EditorCore>['onOpenPublishPanel'];
}) => {
  const onDraftSave = options?.onDraftSave ?? vi.fn().mockResolvedValue(undefined);
  const onOpenPublishPanel = options?.onOpenPublishPanel ?? vi.fn();

  render(
    <EditorCore
      availableTags={availableTags}
      backHref={options?.backHref}
      contentType="article"
      initialPublished={false}
      initialSavedAt={options?.initialSavedAt ?? null}
      initialSlug=""
      initialTags={[]}
      initialTranslations={
        options?.initialTranslations ?? {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '', description: '', title: '' },
        }
      }
      onDirectPublish={options?.onDirectPublish}
      onDraftSave={onDraftSave}
      onOpenPublishPanel={onOpenPublishPanel}
    />,
    { wrapper: RouterTestWrapper },
  );

  return {
    onDraftSave,
    onOpenPublishPanel,
  };
};

describe('EditorCore', () => {
  beforeEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: vi.fn(),
      writable: true,
    });
    installMatchMediaMock(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();

    if (originalScrollToDescriptor) {
      Object.defineProperty(HTMLElement.prototype, 'scrollTo', originalScrollToDescriptor);
      return;
    }

    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollTo;
  });

  it(
    'locale 탭 전환 시 제목과 본문 상태가 서로 섞이지 않는다',
    async () => {
      renderEditorCore();

      fireEvent.change(getTitleInput('KO'), {
        target: { value: '한국어 제목' },
      });
      fireEvent.change(screen.getByRole('textbox', { name: 'Markdown editor input' }), {
        target: { value: '한국어 본문' },
      });

      fireEvent.click(screen.getByRole('tab', { name: 'EN' }));
      fireEvent.change(getTitleInput('EN'), {
        target: { value: 'English title' },
      });
      fireEvent.change(screen.getByRole('textbox', { name: 'Markdown editor input' }), {
        target: { value: 'English body' },
      });

      fireEvent.click(screen.getByRole('tab', { name: 'KO' }));

      await waitFor(() => {
        expect(getTitleInput('KO')).toHaveValue('한국어 제목');
        expect(screen.getByRole('textbox', { name: 'Markdown editor input' })).toHaveValue(
          '한국어 본문',
        );
      });

      fireEvent.click(screen.getByRole('tab', { name: 'EN' }));

      await waitFor(() => {
        expect(getTitleInput('EN')).toHaveValue('English title');
        expect(screen.getByRole('textbox', { name: 'Markdown editor input' })).toHaveValue(
          'English body',
        );
      });
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    'locale별 textarea scroll 위치를 따로 보존한다',
    async () => {
      renderEditorCore();

      const koTextarea = screen.getByRole('textbox', {
        name: 'Markdown editor input',
      }) as HTMLTextAreaElement;
      Object.defineProperty(koTextarea, 'scrollTop', {
        configurable: true,
        value: 120,
        writable: true,
      });
      fireEvent.scroll(koTextarea);

      fireEvent.click(screen.getByRole('tab', { name: 'EN' }));

      const enTextarea = screen.getByRole('textbox', {
        name: 'Markdown editor input',
      }) as HTMLTextAreaElement;
      Object.defineProperty(enTextarea, 'scrollTop', {
        configurable: true,
        value: 48,
        writable: true,
      });
      fireEvent.scroll(enTextarea);

      fireEvent.click(screen.getByRole('tab', { name: 'KO' }));

      await waitFor(() => {
        expect(
          (screen.getByRole('textbox', { name: 'Markdown editor input' }) as HTMLTextAreaElement)
            .scrollTop,
        ).toBe(120);
      });
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    '내용이 있는데 제목이 비어 있으면 인라인 에러를 노출한다',
    async () => {
      renderEditorCore();

      fireEvent.change(screen.getByRole('textbox', { name: 'Markdown editor input' }), {
        target: { value: '내용만 있음' },
      });

      expect(await screen.findByText('제목을 입력해주세요')).toBeTruthy();
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    '모바일에서는 나란히 보기 없이 편집과 미리보기를 전환한다',
    async () => {
      installMatchMediaMock(true);
      renderEditorCore();

      expect(screen.getByRole('button', { name: '편집' })).toBeTruthy();
      expect(screen.getByRole('button', { name: '미리보기' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: '나란히' })).toBeNull();
      expect(screen.getByRole('textbox', { name: 'Markdown editor input' })).toBeTruthy();
      expect(screen.queryByRole('region', { name: 'Markdown preview' })).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: '미리보기' }));

      await waitFor(() => {
        expect(screen.queryByRole('textbox', { name: 'Markdown editor input' })).toBeNull();
        expect(screen.getByRole('button', { name: '미리보기' })).toHaveAttribute(
          'aria-pressed',
          'true',
        );
      });
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    '데스크톱에서는 편집 pane과 미리보기 pane을 동시에 렌더링한다',
    () => {
      renderEditorCore();

      expect(screen.getByRole('region', { name: 'Editor input' })).toBeTruthy();
      expect(screen.getByRole('region', { name: 'Markdown preview' })).toBeTruthy();
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    '숨겨진 locale panel의 제목과 설명도 탭 전환 시 높이를 다시 계산한다',
    async () => {
      renderEditorCore({
        initialTranslations: {
          en: {
            content: '',
            description: '영문 설명이 두 줄로 보이도록 충분히 길게 들어갑니다.',
            title: 'English title that should expand after the tab becomes visible.',
          },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '', description: '', title: '' },
        },
      });

      const enTitleTextarea = document.getElementById('editor-title-en') as HTMLTextAreaElement;
      const enDescriptionTextarea = document.getElementById(
        'editor-description-en',
      ) as HTMLTextAreaElement;

      Object.defineProperty(enTitleTextarea, 'scrollHeight', {
        configurable: true,
        value: 92,
      });
      Object.defineProperty(enDescriptionTextarea, 'scrollHeight', {
        configurable: true,
        value: 76,
      });

      fireEvent.click(screen.getByRole('tab', { name: 'EN' }));

      await waitFor(() => {
        expect(enTitleTextarea.style.height).toMatch(/px$/);
        expect(enDescriptionTextarea.style.height).toMatch(/px$/);
      });
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    'toolbar는 active locale textarea에만 값을 적용한다',
    async () => {
      renderEditorCore();

      fireEvent.click(screen.getByRole('tab', { name: 'EN' }));

      const textarea = screen.getByRole('textbox', {
        name: 'Markdown editor input',
      }) as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: 'OpenAI' } });
      textarea.setSelectionRange(0, 6);

      fireEvent.click(screen.getByRole('button', { name: 'Bold' }));

      await waitFor(() => {
        expect(screen.getByRole('textbox', { name: 'Markdown editor input' })).toHaveValue(
          '**OpenAI**',
        );
      });

      fireEvent.click(screen.getByRole('tab', { name: 'KO' }));

      expect(screen.getByRole('textbox', { name: 'Markdown editor input' })).toHaveValue('');
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    '수동 저장 시 현재 EditorState snapshot을 전달한다',
    async () => {
      const onDraftSave = vi.fn().mockResolvedValue(undefined);

      renderEditorCore({ onDraftSave });

      fireEvent.change(getTitleInput('KO'), {
        target: { value: '저장 제목' },
      });
      fireEvent.change(screen.getByRole('textbox', { name: 'Markdown editor input' }), {
        target: { value: '저장 본문' },
      });
      fireEvent.click(screen.getByRole('button', { name: '태그 0개 선택됨' }));
      fireEvent.click(screen.getByRole('button', { name: '리액트 태그 선택' }));

      fireEvent.click(screen.getByRole('button', { name: '임시저장' }));

      await waitFor(() => {
        expect(onDraftSave).toHaveBeenCalledWith(
          expect.objectContaining({
            dirty: true,
            slug: '',
            tags: ['react'],
            translations: expect.objectContaining({
              ko: expect.objectContaining({
                content: '저장 본문',
                title: '저장 제목',
              }),
            }),
          }),
        );
      });
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    'autosave는 마지막 입력 후 180초 뒤 한 번만 실행된다',
    async () => {
      vi.useFakeTimers();
      // 실행 타임존과 무관하게 로컬 09:07이 되도록 로컬 컴포넌트로 고정한다("저장됨 09:10" 라벨 검증).
      vi.setSystemTime(new Date(2026, 2, 12, 9, 7));
      const onDraftSave = vi.fn().mockResolvedValue(undefined);

      renderEditorCore({ onDraftSave });

      fireEvent.change(getTitleInput('KO'), {
        target: { value: 'autosave title' },
      });
      fireEvent.change(screen.getByRole('textbox', { name: 'Markdown editor input' }), {
        target: { value: 'autosave body' },
      });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(179_999);
      });
      expect(onDraftSave).not.toHaveBeenCalled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });

      expect(onDraftSave).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('status')).toHaveTextContent('저장됨 09:10');
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    '저장 실패 시 토스트를 띄우고 dirty 상태를 유지한다',
    async () => {
      const onDraftSave = vi.fn().mockRejectedValue(new Error('save failed'));

      renderEditorCore({ onDraftSave });

      fireEvent.change(getTitleInput('KO'), {
        target: { value: '실패 제목' },
      });
      fireEvent.change(screen.getByRole('textbox', { name: 'Markdown editor input' }), {
        target: { value: '실패 본문' },
      });
      fireEvent.click(screen.getByRole('button', { name: '임시저장' }));

      expect(
        await screen.findByText('임시 저장에 실패했습니다. 잠시 후 다시 시도해주세요.'),
      ).toBeTruthy();
      expect(screen.getByRole('status')).toHaveTextContent('변경사항 있음');
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    'direct publish는 저장 가능한 상태가 아니면 실행하지 않고 토스트를 띄운다',
    async () => {
      const onDirectPublish = vi.fn().mockResolvedValue(undefined);

      renderEditorCore({
        onDirectPublish,
        onDraftSave: undefined,
        onOpenPublishPanel: undefined,
      });

      fireEvent.click(screen.getByRole('button', { name: '발행하기' }));

      await waitFor(() => {
        expect(onDirectPublish).not.toHaveBeenCalled();
        expect(
          screen.getByText(
            '저장하려면 제목과 본문이 모두 있는 언어 버전이 최소 하나는 필요합니다.',
          ),
        ).toBeTruthy();
      });
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );

  it(
    '저장하지 않은 글이 있을 때 목록으로 나가기를 취소하면 이동하지 않는다',
    () => {
      const confirm = vi.fn().mockReturnValue(false);
      vi.stubGlobal('confirm', confirm);
      renderEditorCore({ backHref: '/admin/content' });

      fireEvent.change(getTitleInput('KO'), { target: { value: '쓰던 글' } });
      const isMoved = fireEvent.click(screen.getByRole('link', { name: '목록으로' }));

      expect(confirm).toHaveBeenCalledTimes(1);
      expect(isMoved).toBe(false);
    },
    EDITOR_CORE_TEST_TIMEOUT_MS,
  );
});
