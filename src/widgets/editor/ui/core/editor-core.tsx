'use client';

import Link from 'next/link';
import React, { useCallback, useMemo, useState } from 'react';
import { css, cva } from 'styled-system/css';

import { buildEditorLinkInsertion } from '@/entities/editor/model/markdown-link';
import {
  applyTextareaTransform,
  continueMarkdownList,
  indentMarkdownList,
  insertTemplate,
  outdentMarkdownList,
} from '@/entities/editor-core/model/selection-utils';
import { LOCALE_CODE_LABELS } from '@/shared/lib/i18n/locale-code-labels';
import { getMarkdownOptions } from '@/shared/lib/markdown/markdown-config';
import { Button } from '@/shared/ui/button/button';
import { ChevronRightIcon } from '@/shared/ui/icons/app-icons';
import { Popover } from '@/shared/ui/popover/popover';
import { TagSelector } from '@/shared/ui/tag-selector/tag-selector';
import { type ToastItem, ToastViewport } from '@/shared/ui/toast/toast';
import {
  EDITOR_LOCALES,
  type EditorCoreProps,
  type EditorPaneMode,
  type EditorState,
  type Locale,
} from '@/widgets/editor/ui/core/editor-core.types';
import {
  createEmptyTranslations,
  formatSavedAtLabel,
  isEditorStateEqual,
  validateEditorState,
} from '@/widgets/editor/ui/core/editor-core.utils';
import {
  buildEditorStateSnapshot,
  getEditorSaveStatusLabel,
} from '@/widgets/editor/ui/core/editor-core-state';
import { EditorLocalePanel } from '@/widgets/editor/ui/core/editor-locale-panel';
import { useEditorBeforeUnloadGuard } from '@/widgets/editor/ui/core/use-editor-before-unload-guard';
import { useEditorLocaleState } from '@/widgets/editor/ui/core/use-editor-locale-state';
import { useEditorPaneMode } from '@/widgets/editor/ui/core/use-editor-pane-mode';
import { useEditorSubmitActions } from '@/widgets/editor/ui/core/use-editor-submit-actions';
import { useIsMobileEditorLayout } from '@/widgets/editor/ui/core/use-mobile-editor-layout';

const PANE_MODE_LABELS: Record<EditorPaneMode, string> = {
  edit: '편집',
  preview: '미리보기',
  split: '나란히',
};

/**
 * locale별 textarea 편집 상호작용을 구성합니다.
 */
export const EditorCore = ({
  availableTags,
  backHref,
  contentType,
  enableAutosave = true,
  extraLocaleFieldLabel,
  initialSavedAt = null,
  initialSlug = '',
  initialTags,
  initialTranslations,
  hideAppFrameFooter = false,
  hideTagSelector = false,
  onDirectPublish,
  onDraftSave,
  onDirectPublishError,
  onOpenPublishPanel,
  publishButtonLabel = '발행하기',
  publishPendingLabel = '발행 중...',
}: EditorCoreProps) => {
  const initialSnapshot = useMemo(
    () =>
      buildEditorStateSnapshot({
        dirty: false,
        slug: initialSlug,
        tags: initialTags,
        translations: {
          ...createEmptyTranslations(),
          ...initialTranslations,
        },
      }),
    [initialSlug, initialTags, initialTranslations],
  );
  const [slug] = useState(initialSlug);
  const [selectedTags, setSelectedTags] = useState(initialTags);
  const {
    activeLocale,
    handleLocaleChange,
    handleTextareaScroll,
    textareaRefs,
    translations,
    updateTranslationField,
  } = useEditorLocaleState({
    initialTranslations: initialSnapshot.translations,
  });
  const [savedState, setSavedState] = useState<EditorState>(initialSnapshot);
  const [toastItems, setToastItems] = useState<ToastItem[]>([]);
  const { availableModes, changePaneMode, paneMode } = useEditorPaneMode(useIsMobileEditorLayout());
  const tagLabel = contentType === 'project' ? '기술 스택' : '태그';
  const markdownOptions = useMemo(() => getMarkdownOptions(), []);

  const currentState = useMemo(
    () =>
      buildEditorStateSnapshot({
        dirty: false,
        slug,
        tags: selectedTags,
        translations,
      }),
    [selectedTags, slug, translations],
  );
  const dirty = useMemo(
    () => !isEditorStateEqual(currentState, savedState),
    [currentState, savedState],
  );
  const validationResult = useMemo(() => validateEditorState(translations), [translations]);
  const activeLocaleHasTitleError =
    validationResult.localeValidation[activeLocale].hasContentWithoutTitle;

  useEditorBeforeUnloadGuard(dirty);

  /**
   * autosave 기준을 만족하면 마지막 입력 후 180초 뒤 draft save를 실행합니다.
   */
  const pushToast = useCallback((item: ToastItem) => {
    setToastItems(previous => [...previous, item]);
  }, []);
  const closeToast = useCallback((id: string) => {
    setToastItems(previous => previous.filter(item => item.id !== id));
  }, []);
  const { handleManualSave, handlePublishAction, isPublishingDirectly, isSaving, lastSavedAt } =
    useEditorSubmitActions({
      currentState: {
        dirty,
        slug,
        tags: selectedTags,
        translations,
      },
      enableAutosave,
      initialSavedAt,
      onDirectPublish,
      onDirectPublishError,
      onDraftSave,
      onOpenPublishPanel,
      onSavedStateChange: setSavedState,
      pushToast,
      validationCanSave: validationResult.canSave,
    });
  const saveStatusLabel = useMemo(
    () =>
      getEditorSaveStatusLabel({
        dirty,
        formatSavedAtLabel,
        isSaving,
        lastSavedAt,
      }),
    [dirty, isSaving, lastSavedAt],
  );

  /**
   * 제목 입력을 locale별로 갱신합니다.
   */
  const handleTitleChange = useCallback(
    (locale: Locale, value: string) => {
      updateTranslationField(locale, 'title', value);
    },
    [updateTranslationField],
  );

  /**
   * 설명 입력을 locale별로 갱신합니다.
   */
  const handleDescriptionChange = useCallback(
    (locale: Locale, value: string) => {
      updateTranslationField(locale, 'description', value);
    },
    [updateTranslationField],
  );

  /**
   * 본문 입력을 locale별로 갱신합니다.
   */
  const handleContentChange = useCallback(
    (locale: Locale, value: string) => {
      updateTranslationField(locale, 'content', value);
    },
    [updateTranslationField],
  );

  /**
   * URL 붙여넣기와 텍스트+URL 붙여넣기를 markdown 링크 문법으로 변환합니다.
   */
  const handleTextareaPaste = useCallback(
    (locale: Locale, currentValue: string, event: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const selectedText = currentValue.slice(
        event.currentTarget.selectionStart,
        event.currentTarget.selectionEnd,
      );
      const insertion = buildEditorLinkInsertion({
        clipboardText: event.clipboardData.getData('text'),
        selectedText,
      });

      if (!insertion) return;

      event.preventDefault();
      applyTextareaTransform(
        event.currentTarget,
        nextValue => handleContentChange(locale, nextValue),
        textarea => insertTemplate(textarea, insertion.text, insertion.text.length),
      );
    },
    [handleContentChange],
  );

  /**
   * markdown 목록 계열의 Enter/Tab 편집 보조 규칙을 유지합니다.
   */
  const handleTextareaKeyDown = useCallback(
    (locale: Locale, event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === 'Enter') {
        const nextValue = continueMarkdownList(event.currentTarget);

        if (!nextValue) return;

        event.preventDefault();
        applyTextareaTransform(
          event.currentTarget,
          nextValueText => handleContentChange(locale, nextValueText),
          () => nextValue,
        );
        return;
      }

      if (event.key !== 'Tab') return;

      const nextValue = event.shiftKey
        ? outdentMarkdownList(event.currentTarget)
        : indentMarkdownList(event.currentTarget);

      if (!nextValue) return;

      event.preventDefault();
      applyTextareaTransform(
        event.currentTarget,
        nextValueText => handleContentChange(locale, nextValueText),
        () => nextValue,
      );
    },
    [handleContentChange],
  );

  /**
   * 저장하지 않은 글이 있으면 나가기 전에 확인합니다.
   * 화면 안의 이동에는 `beforeunload`가 오지 않아 글이 조용히 사라집니다.
   */
  const handleBackClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

      if (!dirty || opensElsewhere) return;
      if (window.confirm('저장하지 않은 글이 있어요. 저장하지 않고 나갈까요?')) return;

      event.preventDefault();
    },
    [dirty],
  );

  return (
    <section
      className={rootClass}
      data-hide-app-frame-footer={hideAppFrameFooter ? 'true' : undefined}
    >
      <header className={headerClass}>
        {backHref ? (
          <Link
            aria-label="목록으로"
            className={backLinkClass}
            href={backHref}
            onClick={handleBackClick}
          >
            <ChevronRightIcon aria-hidden className={backIconClass} color="current" size="md" />
          </Link>
        ) : null}
        <div className={submitGroupClass}>
          <p aria-live="polite" className={saveStatusClass} role="status">
            {saveStatusLabel}
          </p>
          {onDraftSave ? (
            <Button disabled={isSaving} onClick={handleManualSave} size="sm" tone="white">
              임시저장
            </Button>
          ) : null}
          {onDirectPublish || onOpenPublishPanel ? (
            <Button
              disabled={isPublishingDirectly}
              onClick={() => {
                void handlePublishAction();
              }}
              size="sm"
              tone="primary"
              trailingVisual={<ChevronRightIcon aria-hidden color="current" size="md" />}
            >
              {isPublishingDirectly ? publishPendingLabel : publishButtonLabel}
            </Button>
          ) : null}
        </div>
        <div className={viewGroupClass}>
          <div aria-label="언어 선택" className={localeTabListClass} role="tablist">
            {EDITOR_LOCALES.map(locale => (
              <button
                aria-controls={`editor-panel-${locale}`}
                aria-selected={activeLocale === locale}
                className={localeTabRecipe({ active: activeLocale === locale })}
                id={`editor-tab-${locale}`}
                key={locale}
                onClick={() => handleLocaleChange(locale)}
                role="tab"
                type="button"
              >
                {LOCALE_CODE_LABELS[locale]}
              </button>
            ))}
          </div>
          <div aria-label="보기 방식" className={paneModeGroupClass} role="group">
            {availableModes.map(mode => (
              <button
                aria-pressed={paneMode === mode}
                className={paneModeRecipe({ active: paneMode === mode })}
                key={mode}
                onClick={() => changePaneMode(mode)}
                type="button"
              >
                {PANE_MODE_LABELS[mode]}
              </button>
            ))}
          </div>
          {!hideTagSelector ? (
            <Popover
              panelClassName={tagPanelClass}
              panelLabel={`${tagLabel} 선택`}
              triggerAriaLabel={`${tagLabel} ${selectedTags.length}개 선택됨`}
              triggerContent={`${tagLabel} ${selectedTags.length}`}
            >
              <TagSelector
                availableTags={availableTags}
                emptyText={
                  contentType === 'project' ? '사용 가능한 기술 스택이 없습니다.' : undefined
                }
                onChange={setSelectedTags}
                poolLabel={`${tagLabel} 선택기`}
                selectLabel={tagLabel}
                selectedTagSlugs={selectedTags}
              />
            </Popover>
          ) : null}
        </div>
      </header>

      {EDITOR_LOCALES.map(locale => {
        const isActive = locale === activeLocale;

        return (
          <EditorLocalePanel
            activeLocaleHasTitleError={isActive && activeLocaleHasTitleError}
            contentType={contentType}
            extraLocaleFieldLabel={extraLocaleFieldLabel}
            isActive={isActive}
            key={locale}
            locale={locale}
            markdownOptions={markdownOptions}
            onContentChange={handleContentChange}
            onDescriptionChange={handleDescriptionChange}
            onExtraLocaleFieldChange={
              extraLocaleFieldLabel
                ? (nextLocale, value) =>
                    updateTranslationField(nextLocale, 'download_button_label', value)
                : undefined
            }
            onTextareaKeyDown={handleTextareaKeyDown}
            onTextareaPaste={handleTextareaPaste}
            onTextareaScroll={handleTextareaScroll}
            onTitleChange={handleTitleChange}
            paneMode={paneMode}
            textareaRef={textareaRefs[locale]}
            translation={translations[locale]}
          />
        );
      })}

      {toastItems.length > 0 ? (
        <ToastViewport closeLabel="닫기" items={toastItems} onClose={closeToast} />
      ) : null}
    </section>
  );
};

const rootClass = css({
  display: 'flex',
  flexDirection: 'column',
  flex: '1',
  width: 'full',
  minWidth: '0',
  minHeight: '0',
});

const headerClass = css({
  display: 'flex',
  flex: 'none',
  flexWrap: 'wrap',
  alignItems: 'center',
  columnGap: '3',
  rowGap: '1',
  px: { base: '2', md: '4' },
  py: '1.5',
  borderBottomWidth: '1px',
  borderBottomStyle: 'solid',
  borderBottomColor: 'border',
});

const backLinkClass = css({
  display: 'inline-flex',
  flex: 'none',
  alignItems: 'center',
  justifyContent: 'center',
  width: '10',
  height: '10',
  borderRadius: 'full',
  color: 'muted',
  _hover: { color: 'text' },
  _focusVisible: {
    outline: '[2px solid var(--colors-primary)]',
    outlineOffset: '[-2px]',
  },
});

const backIconClass = css({
  transform: 'rotate(180deg)',
});

/** 넓은 화면에서는 오른쪽 끝, 좁은 화면에서는 첫 줄에 둡니다. */
const submitGroupClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2',
  ml: 'auto',
  _desktopUp: { order: '2' },
});

const saveStatusClass = css({
  pr: '1',
  fontSize: 'sm',
  color: 'muted',
  whiteSpace: 'nowrap',
});

const viewGroupClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: { base: '2', md: '4' },
  minWidth: '0',
  _tabletDown: { width: 'full', justifyContent: 'space-between' },
});

const localeTabListClass = css({
  display: 'flex',
  alignItems: 'center',
});

const localeTabRecipe = cva({
  base: {
    minHeight: '9',
    px: '2',
    borderRadius: 'md',
    fontSize: 'sm',
    fontWeight: 'semibold',
    cursor: 'pointer',
    transition: 'colors',
    _focusVisible: {
      outline: '[2px solid var(--colors-primary)]',
      outlineOffset: '[-2px]',
    },
  },
  variants: {
    active: {
      false: { color: 'muted', _hover: { color: 'text' } },
      true: { color: 'primary' },
    },
  },
});

const paneModeGroupClass = css({
  display: 'inline-flex',
  flex: 'none',
  p: '0.5',
  borderRadius: 'full',
  background: 'surfaceMuted',
});

const paneModeRecipe = cva({
  base: {
    minHeight: '8',
    px: '3',
    borderRadius: 'full',
    fontSize: 'sm',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    transition: 'colors',
    _focusVisible: {
      outline: '[2px solid var(--colors-primary)]',
      outlineOffset: '[1px]',
    },
  },
  variants: {
    active: {
      false: { color: 'muted', _hover: { color: 'text' } },
      true: { background: 'surface', color: 'text', fontWeight: 'semibold' },
    },
  },
});

const tagPanelClass = css({
  width: '[min(32rem, calc(100vw - 1rem))]',
  maxHeight: '[60dvh]',
  overflowY: 'auto',
  overscrollBehaviorY: 'contain',
  '&&': { p: '4' },
  _desktopUp: { '&&': { left: '0', right: '[auto]' } },
});
