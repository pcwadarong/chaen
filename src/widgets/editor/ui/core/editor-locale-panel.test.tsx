import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { EditorLocalePanel } from '@/widgets/editor/ui/core/editor-locale-panel';

import '@testing-library/jest-dom/vitest';

vi.mock('@/features/edit-markdown/ui/markdown-toolbar', () => ({
  MarkdownToolbar: () => <div data-testid="markdown-toolbar" />,
}));

vi.mock('@/shared/lib/markdown/rich-markdown', () => ({
  renderRichMarkdown: ({ markdown }: { markdown: string }) => <div>{markdown}</div>,
}));

const baseProps = {
  activeLocaleHasTitleError: false,
  contentType: 'article' as const,
  isActive: true,
  locale: 'ko' as const,
  markdownOptions: {} as never,
  paneMode: 'split' as const,
  onContentChange: vi.fn(),
  onDescriptionChange: vi.fn(),
  onTextareaKeyDown: vi.fn(),
  onTextareaPaste: vi.fn(),
  onTextareaScroll: vi.fn(),
  onTitleChange: vi.fn(),
  textareaRef: { current: null },
  translation: {
    content: '',
    description: '',
    title: '',
  },
};

describe('EditorLocalePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('제목 에러가 있으면 textarea와 에러 메시지를 연결한다', () => {
    render(<EditorLocalePanel {...baseProps} activeLocaleHasTitleError />);
    const titleField = screen.getByLabelText('제목');

    expect(screen.getByRole('alert').textContent).toBe('제목을 입력해주세요');
    expect(titleField.getAttribute('aria-invalid')).toBe('true');
    expect(titleField.getAttribute('aria-describedby')).toBe('editor-title-error-ko');
  });

  it('본문 입력 변경을 locale과 함께 전달한다', () => {
    render(<EditorLocalePanel {...baseProps} />);

    fireEvent.change(screen.getByLabelText('본문 입력'), {
      target: { value: '새 본문' },
    });

    expect(baseProps.onContentChange).toHaveBeenCalledWith('ko', '새 본문');
  });

  it('보기 방식이 바뀌면 제목과 설명 높이를 새 폭에 맞춰 다시 계산한다', () => {
    const { rerender } = render(<EditorLocalePanel {...baseProps} />);
    const titleField = screen.getByLabelText('제목');

    Object.defineProperty(titleField, 'scrollHeight', { configurable: true, value: 84 });
    rerender(<EditorLocalePanel {...baseProps} paneMode="edit" />);

    expect(titleField.style.height).toBe('84px');
  });

  it('창 폭이 바뀌면 제목 높이를 다시 계산한다', () => {
    render(<EditorLocalePanel {...baseProps} />);
    const titleField = screen.getByLabelText('제목');

    Object.defineProperty(titleField, 'scrollHeight', { configurable: true, value: 126 });
    fireEvent(window, new Event('resize'));

    expect(titleField.style.height).toBe('126px');
  });

  it('미리보기만 볼 때는 본문 편집 영역과 서식 도구를 접근성 트리에서 숨긴다', () => {
    render(<EditorLocalePanel {...baseProps} paneMode="preview" />);

    expect(screen.queryByRole('region', { name: '본문 편집' })).toBeNull();
    expect(screen.getByTestId('markdown-toolbar')).not.toBeVisible();
    expect(screen.getByRole('region', { name: '본문 미리보기' })).toBeVisible();
  });
});
