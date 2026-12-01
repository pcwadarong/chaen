'use client';

import React from 'react';
import { MarkdownHooks } from 'react-markdown';
import { css, cva } from 'styled-system/css';

import type { EditorContentType } from '@/entities/editor/model/editor-types';
import { MarkdownToolbar } from '@/features/edit-markdown/ui/markdown-toolbar';
import { LOCALE_CODE_LABELS } from '@/shared/lib/i18n/locale-code-labels';
import { type getMarkdownOptions, markdownBodyClass } from '@/shared/lib/markdown/markdown-config';
import { renderRichMarkdown } from '@/shared/lib/markdown/rich-markdown';
import { Input } from '@/shared/ui/input/input';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { Textarea } from '@/shared/ui/textarea/textarea';
import type {
  EditorPaneMode,
  EditorState,
  Locale,
} from '@/widgets/editor/ui/core/editor-core.types';
import { resizeTextareaToContent } from '@/widgets/editor/ui/core/editor-core-textarea';

type EditorLocalePanelProps = {
  activeLocaleHasTitleError: boolean;
  contentType: EditorContentType;
  extraLocaleFieldLabel?: string;
  isActive: boolean;
  locale: Locale;
  markdownOptions: ReturnType<typeof getMarkdownOptions>;
  onContentChange: (locale: Locale, value: string) => void;
  onDescriptionChange: (locale: Locale, value: string) => void;
  onExtraLocaleFieldChange?: (locale: Locale, value: string) => void;
  onTextareaKeyDown: (locale: Locale, event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onTextareaPaste: (
    locale: Locale,
    currentValue: string,
    event: React.ClipboardEvent<HTMLTextAreaElement>,
  ) => void;
  onTextareaScroll: (locale: Locale, scrollTop: number) => void;
  onTitleChange: (locale: Locale, value: string) => void;
  paneMode: EditorPaneMode;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  translation: EditorState['translations'][Locale];
};

/**
 * locale별 제목/설명/본문 편집 패널과 미리보기 패널을 렌더링합니다.
 * memo 처리로 현재 수정 중인 locale이 아닌 패널은 가능한 한 재렌더를 피합니다.
 */
const EditorLocalePanelBase = ({
  activeLocaleHasTitleError,
  contentType,
  extraLocaleFieldLabel,
  isActive,
  locale,
  markdownOptions,
  onContentChange,
  onDescriptionChange,
  onExtraLocaleFieldChange,
  onTextareaKeyDown,
  onTextareaPaste,
  onTextareaScroll,
  onTitleChange,
  paneMode,
  textareaRef,
  translation,
}: EditorLocalePanelProps) => {
  const localeLabel = LOCALE_CODE_LABELS[locale];
  const titleTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const descriptionTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const shouldRenderPreview = isActive && paneMode !== 'edit';

  // 보기 방식이나 창 폭이 바뀌면 줄바꿈이 달라져 제목과 설명의 높이도 달라집니다.
  React.useLayoutEffect(() => {
    if (!isActive) return;

    /**
     * 제목과 설명 칸을 지금 폭에서 필요한 높이로 맞춥니다.
     */
    const resizeSummaryFields = () => {
      resizeTextareaToContent(titleTextareaRef.current);
      resizeTextareaToContent(descriptionTextareaRef.current);
    };

    resizeSummaryFields();
    window.addEventListener('resize', resizeSummaryFields);

    return () => window.removeEventListener('resize', resizeSummaryFields);
  }, [isActive, paneMode, translation.description, translation.title]);

  return (
    <section
      aria-labelledby={`editor-tab-${locale}`}
      className={localePanelClass}
      hidden={!isActive}
      id={`editor-panel-${locale}`}
      role="tabpanel"
    >
      <div className={toolbarWrapClass} hidden={paneMode === 'preview'}>
        <MarkdownToolbar
          contentType={contentType}
          onChange={nextValue => onContentChange(locale, nextValue)}
          textareaRef={textareaRef}
        />
      </div>

      <div className={panesRecipe({ split: paneMode === 'split' })}>
        <section
          aria-label="본문 편집"
          className={editPaneRecipe({ solo: paneMode === 'edit' })}
          hidden={paneMode === 'preview'}
        >
          <div className={summaryClass}>
            <label className={srOnlyClass} htmlFor={`editor-title-${locale}`}>
              제목
            </label>
            <Textarea
              aria-describedby={
                activeLocaleHasTitleError ? `editor-title-error-${locale}` : undefined
              }
              aria-invalid={activeLocaleHasTitleError ? true : undefined}
              className={titleClass}
              id={`editor-title-${locale}`}
              onChange={event => onTitleChange(locale, event.target.value)}
              placeholder={`${localeLabel} 제목`}
              ref={titleTextareaRef}
              value={translation.title}
            />
            {activeLocaleHasTitleError ? (
              <p className={titleErrorClass} id={`editor-title-error-${locale}`} role="alert">
                제목을 입력해주세요
              </p>
            ) : null}
            <label className={srOnlyClass} htmlFor={`editor-description-${locale}`}>
              설명
            </label>
            <Textarea
              className={descriptionClass}
              id={`editor-description-${locale}`}
              onChange={event => onDescriptionChange(locale, event.target.value)}
              placeholder={`${localeLabel} 설명`}
              ref={descriptionTextareaRef}
              value={translation.description}
            />
            {extraLocaleFieldLabel && onExtraLocaleFieldChange ? (
              <Input
                aria-label={extraLocaleFieldLabel}
                id={`editor-extra-${locale}`}
                onChange={event => onExtraLocaleFieldChange(locale, event.target.value)}
                placeholder={`${localeLabel} ${extraLocaleFieldLabel}`}
                value={translation.download_button_label ?? ''}
              />
            ) : null}
          </div>
          <Textarea
            aria-label="본문 입력"
            autoResize={false}
            className={contentClass}
            onChange={event => onContentChange(locale, event.target.value)}
            onKeyDown={event => onTextareaKeyDown(locale, event)}
            onPaste={event => onTextareaPaste(locale, translation.content, event)}
            onScroll={event => onTextareaScroll(locale, event.currentTarget.scrollTop)}
            placeholder="마크다운 본문을 입력하세요"
            ref={textareaRef}
            value={translation.content}
          />
        </section>

        <section
          aria-label="본문 미리보기"
          className={previewPaneRecipe({ solo: paneMode === 'preview' })}
          hidden={paneMode === 'edit'}
        >
          {shouldRenderPreview && translation.content.trim().length > 0 ? (
            <div className={markdownBodyClass}>
              {renderRichMarkdown({
                markdown: translation.content,
                renderMarkdownFragment: (fragmentMarkdown, key) => (
                  <MarkdownHooks key={key} {...markdownOptions}>
                    {fragmentMarkdown}
                  </MarkdownHooks>
                ),
              })}
            </div>
          ) : (
            <p className={emptyPreviewClass}>미리보기 내용이 없습니다.</p>
          )}
        </section>
      </div>
    </section>
  );
};

EditorLocalePanelBase.displayName = 'EditorLocalePanel';

export const EditorLocalePanel = React.memo(EditorLocalePanelBase);

const localePanelClass = css({
  display: 'flex',
  flexDirection: 'column',
  flex: '1',
  minWidth: '0',
  minHeight: '0',
});

/** 도구 20개가 한 줄에 다 보이도록, 본문 칸이 아니라 화면 폭 전체에 둡니다. */
const toolbarWrapClass = css({
  flex: 'none',
  minWidth: '0',
  px: { base: '2', md: '4' },
  py: '1',
  borderBottomWidth: '1px',
  borderBottomStyle: 'solid',
  borderBottomColor: 'border',
  '& [role="toolbar"]': { pb: '0', gap: '1' },
  '& [role="toolbar"] > *': { gap: '1' },
});

const panesRecipe = cva({
  base: {
    display: 'grid',
    flex: '1',
    minWidth: '0',
    minHeight: '0',
    gridTemplateRows: 'minmax(0, 1fr)',
  },
  variants: {
    split: {
      false: { gridTemplateColumns: 'minmax(0, 1fr)' },
      true: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    },
  },
});

/** 하나만 볼 때는 스크롤바를 화면 끝에 두고, 글줄만 읽기 좋은 폭으로 모읍니다. */
const soloPadding = '[max(1rem, calc((100% - 61.25rem) / 2))]';

const editPaneRecipe = cva({
  base: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: '0',
    minHeight: '0',
  },
  variants: {
    solo: {
      false: { '&& > *': { px: '6' } },
      true: { '&& > *': { px: soloPadding } },
    },
  },
});

const summaryClass = css({
  display: 'grid',
  flex: 'none',
  pt: '4',
});

const plainFieldStyle = {
  px: '0',
  borderWidth: '0',
  borderRadius: '[0]',
} as const;

/** 테두리를 없앤 입력칸은 커서로 위치를 알리고, 키보드 초점은 왼쪽 선으로도 보여줍니다. */
const plainFieldFocusStyle = {
  outline: '[none]',
  boxShadow: '[-2px 0 0 var(--colors-primary)]',
} as const;

const titleClass = css({
  '&&': {
    ...plainFieldStyle,
    py: '1',
    fontSize: '2xl',
    fontWeight: 'bold',
    lineHeight: 'snug',
    _focusVisible: plainFieldFocusStyle,
  },
});

const descriptionClass = css({
  '&&': {
    ...plainFieldStyle,
    py: '1',
    color: 'muted',
    _focusVisible: plainFieldFocusStyle,
  },
});

const titleErrorClass = css({
  fontSize: 'sm',
  color: 'error',
});

const contentClass = css({
  flex: '1',
  minHeight: '0',
  '&&': {
    borderWidth: '0',
    borderRadius: '[0]',
    pt: '4',
    pb: '16',
    resize: 'none',
    overflowY: 'auto',
    fontFamily: 'mono',
    lineHeight: 'relaxed',
    _focusVisible: {
      outline: '[none]',
      boxShadow: '[inset 2px 0 0 var(--colors-primary)]',
    },
  },
  overscrollBehaviorY: 'contain',
});

const previewPaneRecipe = cva({
  base: {
    minWidth: '0',
    minHeight: '0',
    overflowY: 'auto',
    overscrollBehaviorY: 'contain',
    pt: '4',
    pb: '16',
  },
  variants: {
    solo: {
      false: {
        px: '6',
        borderLeftWidth: '1px',
        borderLeftStyle: 'solid',
        borderLeftColor: 'border',
      },
      true: { px: soloPadding },
    },
  },
});

const emptyPreviewClass = css({
  fontSize: 'sm',
  color: 'muted',
});
