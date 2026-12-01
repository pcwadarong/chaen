'use client';

import { MarkdownEditor, type MarkdownEditorHostAdapters } from 'chaeditor/react';
import React from 'react';
import { css } from 'styled-system/css';

import type { EditorContentType } from '@/entities/editor/model/editor-types';
import { LOCALE_CODE_LABELS } from '@/shared/lib/i18n/locale-code-labels';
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
  adapters: MarkdownEditorHostAdapters;
  activeLocaleHasTitleError: boolean;
  contentType: EditorContentType;
  extraLocaleFieldLabel?: string;
  isActive: boolean;
  locale: Locale;
  onContentChange: (locale: Locale, value: string) => void;
  onDescriptionChange: (locale: Locale, value: string) => void;
  onExtraLocaleFieldChange?: (locale: Locale, value: string) => void;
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
  adapters,
  activeLocaleHasTitleError,
  contentType,
  extraLocaleFieldLabel,
  isActive,
  locale,
  onContentChange,
  onDescriptionChange,
  onExtraLocaleFieldChange,
  onTitleChange,
  paneMode,
  textareaRef,
  translation,
}: EditorLocalePanelProps) => {
  const localeLabel = LOCALE_CODE_LABELS[locale];
  const titleTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const descriptionTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);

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
      <MarkdownEditor
        adapters={adapters}
        contentType={contentType}
        editorHeader={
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
        }
        layout="fill"
        locale={locale}
        onChange={nextValue => onContentChange(locale, nextValue)}
        placeholder="마크다운 본문을 입력하세요"
        previewEmptyText="미리보기 내용이 없습니다."
        textareaRef={textareaRef}
        value={translation.content}
        // 보이지 않는 언어까지 미리보기를 그리지 않도록 합니다.
        viewMode={isActive ? paneMode : 'edit'}
      />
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
