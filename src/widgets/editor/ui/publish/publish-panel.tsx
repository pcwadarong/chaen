'use client';

import { useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css, cva, cx } from 'styled-system/css';

import { uploadEditorImage } from '@/entities/editor/api/upload-editor-image';
import { buildPublishDiff } from '@/entities/editor/model/build-publish-diff';
import {
  createEditorError,
  EDITOR_ERROR_MESSAGE,
  parseEditorError,
  resolveEditorPublishInlineErrorField,
} from '@/entities/editor/model/editor-error';
import { editor, type EditorSlugCheckType } from '@/shared/lib/query/query-keys';
import { normalizeSlugInput } from '@/shared/lib/slug/slug';
import { Button } from '@/shared/ui/button/button';
import { SlideOver } from '@/shared/ui/slide-over/slide-over';
import { ToastViewport } from '@/shared/ui/toast/toast';
import { XButton } from '@/shared/ui/x-button/x-button';
import type {
  PublishPanelProps,
  PublishSettings,
  PublishVisibility,
} from '@/widgets/editor/ui/core/editor-core.types';
import { PublishDiffReview } from '@/widgets/editor/ui/publish/publish-diff-review';
import {
  buildPublishSettings,
  createDefaultPublishSettings,
  shouldShowPublishCommentsSetting,
  toScheduledPublishUtcIso,
  validatePublishSettings,
} from '@/widgets/editor/ui/publish/publish-panel.utils';
import {
  getInitialScheduleFields,
  getLocalScheduleMinFields,
  type PublishMode,
} from '@/widgets/editor/ui/publish/publish-panel-schedule';
import {
  PublishProjectLinksSection,
  PublishScheduleSection,
  PublishThumbnailSection,
  PublishVisibilitySection,
} from '@/widgets/editor/ui/publish/publish-panel-sections';
import { PublishSlugInput } from '@/widgets/editor/ui/publish/publish-slug-input';

type PublishErrors = {
  githubUrl?: string;
  koTitle?: string;
  publishAt?: string;
  slug?: string;
  thumbnail?: string;
  websiteUrl?: string;
};

/**
 * 패널이 열릴 때 editor 상태와 초기 발행 설정을 form 값으로 동기화합니다.
 */
const createInitialFormState = ({
  contentType,
  editorSlug,
  initialSettings,
}: {
  contentType: PublishPanelProps['contentType'];
  editorSlug: string;
  initialSettings?: PublishSettings;
}) => {
  const scheduleFields = getInitialScheduleFields(initialSettings?.publishAt ?? null);
  const defaultSettings = createDefaultPublishSettings({
    contentType,
    initialSettings,
    slug: editorSlug,
  });

  return {
    allowComments: defaultSettings.allowComments,
    dateInput: scheduleFields.dateInput,
    githubUrl: defaultSettings.githubUrl,
    publishMode: scheduleFields.publishMode,
    slug: defaultSettings.slug,
    thumbnailUrl: defaultSettings.thumbnailUrl,
    timeInput: scheduleFields.timeInput,
    visibility: defaultSettings.visibility,
    websiteUrl: defaultSettings.websiteUrl,
  };
};

/**
 * 발행 설정이 필드 단위로 같은지 비교합니다.
 */
const isSamePublishSettings = (left: PublishSettings, right: PublishSettings) =>
  left.allowComments === right.allowComments &&
  left.githubUrl === right.githubUrl &&
  left.publishAt === right.publishAt &&
  left.slug === right.slug &&
  left.thumbnailUrl === right.thumbnailUrl &&
  left.visibility === right.visibility &&
  left.websiteUrl === right.websiteUrl;

/**
 * 발행 설정을 우측 슬라이드 패널로 편집합니다.
 */
export const PublishPanel = ({
  contentId,
  contentType,
  editorState,
  initialSettings,
  isOpen,
  isPublished = false,
  publicationState = 'draft',
  onClose,
  onSettingsChange,
  onSubmit,
  publishedSnapshot,
}: PublishPanelProps) => {
  const queryClient = useQueryClient();
  const showPublishCommentsSetting = shouldShowPublishCommentsSetting(contentType);
  const [slug, setSlug] = useState('');
  const [visibility, setVisibility] = useState<PublishVisibility>('public');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [allowComments, setAllowComments] = useState(true);
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [publishMode, setPublishMode] = useState<PublishMode>('immediate');
  const [dateInput, setDateInput] = useState('');
  const [timeInput, setTimeInput] = useState('');
  const [errors, setErrors] = useState<PublishErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // 발행된 글은 발행하기 전에 바뀐 내용을 한 번 거칩니다.
  const [isReviewing, setIsReviewing] = useState(false);
  // 닫은 뒤에 실패하면 패널 안의 문구가 보이지 않아, 우하단 알림으로 알립니다.
  const [closedError, setClosedError] = useState<string | null>(null);
  const isOpenRef = useRef(isOpen);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const hasInitializedWhileOpenRef = useRef(false);
  const verifiedSlugRef = useRef<string | null>(null);
  const pendingInitialSettingsRef = useRef<PublishSettings | null>(null);
  const openedAtRef = useRef<Date | null>(null);
  const isScheduleLocked = publicationState === 'published';

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) setClosedError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setIsReviewing(false);
      hasInitializedWhileOpenRef.current = false;
      verifiedSlugRef.current = null;
      pendingInitialSettingsRef.current = null;
      openedAtRef.current = null;
      return;
    }

    if (hasInitializedWhileOpenRef.current) return;

    openedAtRef.current = new Date();

    const nextFormState = createInitialFormState({
      contentType,
      editorSlug: editorState.slug,
      initialSettings,
    });
    const nextSettings = buildPublishSettings(nextFormState);

    hasInitializedWhileOpenRef.current = true;
    pendingInitialSettingsRef.current = nextSettings;

    setSlug(nextFormState.slug);
    verifiedSlugRef.current = isPublished ? normalizeSlugInput(nextFormState.slug) : null;
    setVisibility(nextFormState.visibility);
    setThumbnailUrl(nextFormState.thumbnailUrl);
    setAllowComments(nextFormState.allowComments);
    setWebsiteUrl(nextFormState.websiteUrl);
    setGithubUrl(nextFormState.githubUrl);
    setPublishMode(nextFormState.publishMode);
    setDateInput(nextFormState.dateInput);
    setTimeInput(nextFormState.timeInput);
    setErrors({});
    setSubmitError(null);
  }, [contentType, editorState.slug, initialSettings, isOpen, isPublished]);

  useEffect(() => {
    if (!isOpen || !isScheduleLocked || publishMode === 'immediate') return;

    setPublishMode('immediate');
    setDateInput('');
    setTimeInput('');
  }, [isOpen, isScheduleLocked, publishMode]);

  const scheduledUtcIso = useMemo(
    () => toScheduledPublishUtcIso(dateInput, timeInput),
    [dateInput, timeInput],
  );
  const { minDateInput, minTimeInput } = getLocalScheduleMinFields(
    openedAtRef.current ?? new Date(),
  );
  const effectiveMinTimeInput =
    publishMode === 'scheduled' && (!dateInput || dateInput === minDateInput)
      ? minTimeInput
      : undefined;
  const currentSettings = useMemo(
    () =>
      buildPublishSettings({
        allowComments: showPublishCommentsSetting ? allowComments : false,
        dateInput,
        githubUrl,
        publishMode,
        slug,
        thumbnailUrl,
        timeInput,
        visibility,
        websiteUrl,
      }),
    [
      allowComments,
      dateInput,
      githubUrl,
      publishMode,
      showPublishCommentsSetting,
      slug,
      thumbnailUrl,
      timeInput,
      visibility,
      websiteUrl,
    ],
  );

  const thumbnailPreviewUrl = thumbnailUrl.trim();
  const publishDiff = useMemo(
    () =>
      isReviewing && publishedSnapshot
        ? buildPublishDiff(
            publishedSnapshot,
            {
              settings: currentSettings,
              tags: editorState.tags,
              translations: editorState.translations,
            },
            { compareSchedule: !isScheduleLocked },
          )
        : null,
    [
      currentSettings,
      editorState.tags,
      editorState.translations,
      isReviewing,
      isScheduleLocked,
      publishedSnapshot,
    ],
  );

  useEffect(() => {
    // 화면이 설정에서 차이로 바뀐 걸 화면낭독기와 키보드 사용자도 알 수 있게 제목으로 옮깁니다.
    if (isReviewing) titleRef.current?.focus();
  }, [isReviewing]);

  useEffect(() => {
    if (!isOpen || !onSettingsChange) return;

    if (pendingInitialSettingsRef.current) {
      if (!isSamePublishSettings(currentSettings, pendingInitialSettingsRef.current)) {
        return;
      }

      pendingInitialSettingsRef.current = null;
    }

    onSettingsChange(currentSettings);
  }, [currentSettings, isOpen, onSettingsChange]);

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);
  const handleSlugChange = useCallback((value: string) => {
    setSlug(previous => (previous === value ? previous : value));
    verifiedSlugRef.current =
      verifiedSlugRef.current === normalizeSlugInput(value) ? verifiedSlugRef.current : null;
    setErrors(previous => (previous.slug ? { ...previous, slug: undefined } : previous));
  }, []);
  const handleThumbnailUrlChange = useCallback((value: string) => {
    setThumbnailUrl(previous => (previous === value ? previous : value));
  }, []);
  const handleWebsiteUrlChange = useCallback((value: string) => {
    setWebsiteUrl(previous => (previous === value ? previous : value));
    setErrors(previous =>
      previous.websiteUrl ? { ...previous, websiteUrl: undefined } : previous,
    );
  }, []);
  const handleGithubUrlChange = useCallback((value: string) => {
    setGithubUrl(previous => (previous === value ? previous : value));
    setErrors(previous => (previous.githubUrl ? { ...previous, githubUrl: undefined } : previous));
  }, []);
  const handleAllowCommentsChange = useCallback((checked: boolean) => {
    setAllowComments(previous => (previous === checked ? previous : checked));
  }, []);
  const handleVisibilityChange = useCallback((nextVisibility: PublishVisibility) => {
    setVisibility(previous => (previous === nextVisibility ? previous : nextVisibility));
  }, []);
  const handlePublishModeChange = useCallback((nextMode: PublishMode) => {
    setPublishMode(previous => (previous === nextMode ? previous : nextMode));
  }, []);
  const handleDateInputChange = useCallback((value: string) => {
    setDateInput(previous => (previous === value ? previous : value));
  }, []);
  const handleTimeInputChange = useCallback((value: string) => {
    setTimeInput(previous => (previous === value ? previous : value));
  }, []);

  /**
   * 슬러그 중복 여부를 관리자 확인 API로 검사합니다.
   */
  const handleCheckDuplicate = useCallback(
    async (nextSlug: string) => {
      // 디바운스 체크와 제출 시 재체크가 같은 키로 dedupe되도록 React Query 캐시를 경유합니다.
      const duplicate = await queryClient.fetchQuery({
        queryFn: async ({ signal }) => {
          const searchParams = new URLSearchParams({
            slug: nextSlug,
            type: contentType,
          });

          if (contentId) {
            searchParams.set('excludeId', contentId);
          }

          const response = await fetch(`/api/editor/slug-check?${searchParams.toString()}`, {
            signal,
          });
          const body = (await response.json()) as {
            duplicate?: boolean;
            error?: string;
            message?: string;
          };

          if (!response.ok || typeof body.duplicate !== 'boolean') {
            throw createEditorError(
              'slugCheckFailed',
              body.error ?? body.message ?? EDITOR_ERROR_MESSAGE.slugCheckFailed,
            );
          }

          return body.duplicate;
        },
        queryKey: editor.slugCheck(contentType as EditorSlugCheckType, nextSlug, contentId),
        staleTime: 30_000,
      });

      if (!duplicate) {
        verifiedSlugRef.current = nextSlug;
        setErrors(previous => (previous.slug ? { ...previous, slug: undefined } : previous));
      }

      return duplicate;
    },
    [contentId, contentType, queryClient],
  );

  /**
   * 썸네일 파일을 업로드하고 공개 URL을 form 상태에 반영합니다.
   */
  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];

      if (!file) return;

      setIsUploading(true);
      setErrors(previous => ({ ...previous, thumbnail: undefined }));

      try {
        setThumbnailUrl(
          await uploadEditorImage({
            contentType,
            file,
            imageKind: 'thumbnail',
          }),
        );
      } catch {
        const message = EDITOR_ERROR_MESSAGE.thumbnailUploadFailedWithRetry;
        if (!isOpenRef.current) {
          setClosedError(message);
          return;
        }

        setErrors(previous => ({ ...previous, thumbnail: message }));
        // 썸네일 칸은 설정 화면에만 있습니다.
        setIsReviewing(false);
      } finally {
        setIsUploading(false);
        event.target.value = '';
      }
    },
    [contentType],
  );

  /**
   * 현재 form 값으로 최종 발행 설정을 검증한 뒤 제출합니다.
   */
  const handleSubmit = useCallback(async () => {
    const nextSettings = currentSettings;
    const nextErrors = validatePublishSettings({
      editorState,
      verifiedSlug: isPublished ? normalizeSlugInput(slug) : verifiedSlugRef.current,
      settings: nextSettings,
    });

    setErrors(nextErrors);
    setSubmitError(null);

    if (Object.keys(nextErrors).length > 0) {
      // 오류 문구는 설정 화면에 있어서, 확인 화면에 머물면 아무 반응이 없는 것처럼 보입니다.
      setIsReviewing(false);
      return;
    }

    if (publishedSnapshot && !isReviewing) {
      setIsReviewing(true);
      return;
    }

    setIsSubmitting(true);

    try {
      await onSubmit(nextSettings);
      onClose();
    } catch (error) {
      const parsedError = parseEditorError(error, 'publishFailed');
      if (!isOpenRef.current) {
        setClosedError(parsedError.message);
        return;
      }

      const inlineField = resolveEditorPublishInlineErrorField(parsedError.code);

      if (inlineField) {
        setErrors(previous => ({
          ...previous,
          [inlineField]: parsedError.message,
        }));
        setIsReviewing(false);
      } else {
        setSubmitError(parsedError.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [
    currentSettings,
    editorState,
    isPublished,
    isReviewing,
    onClose,
    onSubmit,
    publishedSnapshot,
    slug,
  ]);
  const handleBackToSettings = useCallback(() => {
    setIsReviewing(false);
  }, []);
  const handleSubmitClick = useCallback(() => {
    void handleSubmit();
  }, [handleSubmit]);

  return (
    <>
      <SlideOver
        ariaLabelledBy="publish-panel-title"
        className={panelClass({ isReviewing })}
        isOpen={isOpen}
        onClose={handleClose}
      >
        <div className={panelHeaderClass}>
          <h2 className={panelTitleClass} id="publish-panel-title" ref={titleRef} tabIndex={-1}>
            {isReviewing ? '바뀐 내용 확인' : '발행 설정'}
          </h2>
          <XButton ariaLabel="발행 설정 닫기" onClick={handleClose} />
        </div>

        {publishDiff ? (
          <div className={panelBodyClass} key="review" onClick={event => event.stopPropagation()}>
            <PublishDiffReview diff={publishDiff} />
          </div>
        ) : null}

        <div
          className={panelBodyClass}
          hidden={isReviewing}
          onClick={event => event.stopPropagation()}
        >
          <section className={sectionClass}>
            <PublishSlugInput
              isPublished={isPublished}
              onChange={handleSlugChange}
              onCheckDuplicate={handleCheckDuplicate}
              showEmptyError={errors.slug === EDITOR_ERROR_MESSAGE.missingSlug}
              value={slug}
            />
            {errors.slug ? (
              <p className={errorTextClass} id="publish-panel-slug-error" role="alert">
                {errors.slug}
              </p>
            ) : null}
          </section>

          <PublishVisibilitySection onChange={handleVisibilityChange} value={visibility} />

          <PublishThumbnailSection
            error={errors.thumbnail}
            isUploading={isUploading}
            onFileChange={handleFileChange}
            onThumbnailUrlChange={handleThumbnailUrlChange}
            thumbnailPreviewUrl={thumbnailPreviewUrl}
            thumbnailUrl={thumbnailUrl}
          />

          {contentType === 'project' ? (
            <PublishProjectLinksSection
              githubUrl={githubUrl}
              githubUrlError={errors.githubUrl}
              onGithubUrlChange={handleGithubUrlChange}
              onWebsiteUrlChange={handleWebsiteUrlChange}
              websiteUrl={websiteUrl}
              websiteUrlError={errors.websiteUrl}
            />
          ) : null}

          {showPublishCommentsSetting ? (
            <section className={sectionClass}>
              <label className={checkboxLabelClass}>
                <input
                  checked={allowComments}
                  className={checkboxClass}
                  onChange={event => handleAllowCommentsChange(event.target.checked)}
                  type="checkbox"
                />
                댓글 허용
              </label>
            </section>
          ) : null}

          <PublishScheduleSection
            dateInput={dateInput}
            error={errors.publishAt}
            isScheduleLocked={isScheduleLocked}
            minDateInput={minDateInput}
            minTimeInput={effectiveMinTimeInput}
            onDateChange={handleDateInputChange}
            onPublishModeChange={handlePublishModeChange}
            onTimeChange={handleTimeInputChange}
            publishMode={publishMode}
            scheduledUtcIso={scheduledUtcIso}
            timeInput={timeInput}
          />

          {errors.koTitle ? (
            <p className={errorTextClass} role="alert">
              {errors.koTitle}
            </p>
          ) : null}
        </div>

        <div className={panelFooterClass}>
          {/* 우하단 알림은 발행 버튼을 덮으므로, 실패는 버튼 바로 위에 적습니다. */}
          {submitError ? (
            <p className={cx(errorTextClass, submitErrorClass)} role="alert">
              {submitError}
            </p>
          ) : null}
          <Button onClick={isReviewing ? handleBackToSettings : handleClose} size="sm" tone="white">
            {isReviewing ? '뒤로' : '취소'}
          </Button>
          <Button disabled={isSubmitting} onClick={handleSubmitClick} size="sm" tone="primary">
            {isSubmitting ? (
              <>
                <span aria-hidden className={loadingSpinnerClass} />
                발행 중...
              </>
            ) : isReviewing ? (
              '이대로 발행'
            ) : (
              '발행하기'
            )}
          </Button>
        </div>
      </SlideOver>
      <ToastViewport
        closeLabel="알림 닫기"
        items={
          closedError ? [{ id: 'publish-closed-error', message: closedError, tone: 'error' }] : []
        }
        onClose={() => setClosedError(null)}
      />
    </>
  );
};

const panelClass = cva({
  base: {
    zIndex: '90',
    display: 'grid',
    gridTemplateRows: 'auto 1fr auto',
    width: 'full',
    maxWidth: '[30rem]',
    height: 'dvh',
    bg: 'surface',
    borderLeftWidth: '1px',
    borderLeftStyle: 'solid',
    borderLeftColor: 'border',
    boxShadow: 'floating',
  },
  // 본문 줄을 비교하려면 설정 칸보다 넓어야 해서, 차이를 볼 때만 패널을 넓힙니다.
  variants: { isReviewing: { false: {}, true: { maxWidth: '[48rem]' } } },
});

const panelHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  // 화면 오른쪽 끝에서 나오는 패널이라 오른쪽 노치와 위아래 끝을 비킵니다.
  pl: '5',
  pr: '[max(var(--spacing-5), env(safe-area-inset-right))]',
  pt: '[max(var(--spacing-4), env(safe-area-inset-top))]',
  pb: '4',
  borderBottomWidth: '1px',
  borderBottomStyle: 'solid',
  borderBottomColor: 'border',
});

const panelTitleClass = css({
  borderRadius: 'sm',
  _focusVisible: {
    outline: '[2px solid var(--colors-primary)]',
    outlineOffset: '[2px]',
  },
  fontSize: 'xl',
  fontWeight: '[700]',
  letterSpacing: '[-0.02em]',
});

const panelBodyClass = css({
  overflowY: 'auto',
  pl: '5',
  pr: '[max(var(--spacing-5), env(safe-area-inset-right))]',
  py: '5',
  display: 'grid',
  alignContent: 'start',
  gap: '6',
  // 차이를 보는 동안 설정 칸은 지우지 않고 숨겨, 입력 중이던 값과 주소 확인 결과를 그대로 둡니다.
  '&[hidden]': { display: 'none' },
});

const sectionClass = css({
  display: 'grid',
  gap: '3',
});

const checkboxLabelClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '3',
  fontSize: 'sm',
  fontWeight: '[600]',
  cursor: 'pointer',
});

const checkboxClass = css({
  width: '4',
  height: '4',
});

const errorTextClass = css({
  fontSize: 'xs',
  color: 'error',
});

const submitErrorClass = css({ flexBasis: 'full' });

const panelFooterClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  gap: '3',
  pl: '5',
  pr: '[max(var(--spacing-5), env(safe-area-inset-right))]',
  pt: '4',
  pb: '[max(var(--spacing-4), env(safe-area-inset-bottom))]',
  borderTopWidth: '1px',
  borderTopStyle: 'solid',
  borderTopColor: 'border',
});

const loadingSpinnerClass = css({
  display: 'inline-block',
  width: '4',
  height: '4',
  borderRadius: 'full',
  borderWidth: '2px',
  borderStyle: 'solid',
  borderColor: '[rgba(255,255,255,0.45)]',
  borderTopColor: 'white',
  animation: '[spin_0.8s_linear_infinite]',
});
