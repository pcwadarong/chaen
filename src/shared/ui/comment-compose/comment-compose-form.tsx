'use client';

import React, {
  type FormHTMLAttributes,
  type KeyboardEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { css, cx } from 'styled-system/css';

import type { ActionResult } from '@/shared/lib/action/action-result';
import type { CommentComposeValues } from '@/shared/lib/comment-compose';
import {
  hasMinCommentComposePasswordLength,
  isValidCommentComposeAuthorBlogUrl,
  isValidCommentComposeAuthorName,
  normalizeCommentComposePassword,
} from '@/shared/lib/comment-compose';
import { CommentComposeActions } from '@/shared/ui/comment-compose/comment-compose-actions';
import { CommentComposeContentField } from '@/shared/ui/comment-compose/comment-compose-content-field';
import { CommentComposeProfileFields } from '@/shared/ui/comment-compose/comment-compose-profile-fields';
import { CommentComposeReplyPreview } from '@/shared/ui/comment-compose/comment-compose-reply-preview';
import { useCommentComposeFixedHeightVar } from '@/shared/ui/comment-compose/use-comment-compose-fixed-height-var';

type CommentComposeFormLayout = 'embedded' | 'fixed' | 'panel';
type CommentComposeAuthorMode = 'manual' | 'preset';

type CommentComposeFormProps = {
  formAction?: FormHTMLAttributes<HTMLFormElement>['action'];
  hiddenFields?: Record<string, string | null | undefined>;
  allowSecretToggle?: boolean;
  authorBlogUrlLabel: string;
  authorBlogUrlInvalidMessage: string;
  authorBlogUrlPlaceholder: string;
  authorMode?: CommentComposeAuthorMode;
  authorNamePlaceholder: string;
  authorNameLabel: string;
  characterCountLabel: string;
  contentLabel: string;
  contentShortcutHint: string;
  isReplyMode: boolean;
  isSubmittingOverride?: boolean;
  layout?: CommentComposeFormLayout;
  onSubmit?: (values: CommentComposeValues) => Promise<void> | void;
  onReplyTargetReset?: () => void;
  passwordPlaceholder: string;
  passwordLabel: string;
  presetAuthorName?: string;
  replyPreviewLabel: string;
  replyTargetContent: string | null;
  replyTargetResetLabel?: string;
  secretLabel: string;
  showReplyPreview?: boolean;
  submitLabel: string;
  submissionResult?: ActionResult<unknown> | null;
  textareaAutoResize?: boolean;
  textareaRows?: number;
  textPlaceholder: string;
};

const LOCAL_STORAGE_KEY = 'guestbook_profile_v1';

/**
 * 댓글/방명록 작성 폼입니다.
 * 이름/블로그 필드는 로컬스토리지에 저장해 다음 작성 시 재사용합니다.
 */
export const CommentComposeForm = ({
  formAction,
  hiddenFields,
  allowSecretToggle = true,
  authorBlogUrlLabel,
  authorBlogUrlInvalidMessage,
  authorBlogUrlPlaceholder,
  authorMode = 'manual',
  authorNamePlaceholder,
  authorNameLabel,
  characterCountLabel,
  contentLabel,
  contentShortcutHint,
  isSubmittingOverride,
  isReplyMode,
  layout = 'fixed',
  onSubmit,
  onReplyTargetReset,
  passwordPlaceholder,
  passwordLabel,
  presetAuthorName = '',
  replyPreviewLabel,
  replyTargetContent,
  replyTargetResetLabel,
  secretLabel,
  showReplyPreview = true,
  submitLabel,
  submissionResult,
  textareaAutoResize = true,
  textareaRows = 1,
  textPlaceholder,
}: CommentComposeFormProps) => {
  const [authorName, setAuthorName] = useState('');
  const [password, setPassword] = useState('');
  const [authorBlogUrl, setAuthorBlogUrl] = useState('');
  const [authorBlogUrlError, setAuthorBlogUrlError] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [isSecret, setIsSecret] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);
  const isPresetAuthorMode = authorMode === 'preset';
  const isFixedLayout = layout === 'fixed';
  const authorNameId = useId();
  const passwordId = useId();
  const authorBlogUrlId = useId();
  const authorBlogUrlErrorId = useId();
  const contentId = useId();
  const characterCountId = useId();
  const contentShortcutHintId = useId();
  const secretCheckboxId = useId();

  useEffect(() => {
    const stored = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!stored) return;

    try {
      const parsed = JSON.parse(stored) as { authorBlogUrl?: string; authorName?: string };
      if (parsed.authorName) setAuthorName(parsed.authorName);
      if (parsed.authorBlogUrl) setAuthorBlogUrl(parsed.authorBlogUrl);
    } catch {
      // 파싱 실패 시 저장값을 무시합니다.
    }
  }, []);

  // 이름과 블로그 URL이 변경될 때마다 로컬스토리지에 저장
  useEffect(() => {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify({
        authorName,
        authorBlogUrl,
      }),
    );
  }, [authorBlogUrl, authorName]);

  const charCountText = useMemo(() => `${content.length}/3000`, [content.length]);
  const isServerActionMode = Boolean(formAction);
  const resolvedIsSubmitting = isSubmittingOverride ?? isSubmitting;
  const isReplyPreviewVisible = isReplyMode && showReplyPreview;
  // 접을지는 CSS가 `:focus-within`으로 판단하고, JS는 서버 렌더와 같은 값이 나오는 조건만 표식으로 넘깁니다.
  // JS 상태로 펼치면 hydration 전에는 펼칠 수단이 없고, 숨은 required 입력에서 제출 검증이 멈춥니다.
  const isComposeCollapsible = isFixedLayout && !isPresetAuthorMode;
  // 답신 대상이나 URL 에러가 떠 있을 때 접으면 사용자가 보던 것이 사라집니다.
  const isComposePinned = isReplyPreviewVisible || Boolean(authorBlogUrlError);

  // 관리자(preset)의 하단 고정 폼은 답신 미리보기가 없으면 윗줄에 넣을 것이 없습니다.
  // 빈 줄을 남기면 grid gap만큼 폼이 두꺼워집니다.
  const shouldRenderTopRow = layout === 'embedded' || !isPresetAuthorMode || isReplyPreviewVisible;

  useCommentComposeFixedHeightVar(formRef, isFixedLayout);

  const submit = useCallback(async () => {
    if (!onSubmit) return;
    if (!content.trim()) return;
    if (
      !isPresetAuthorMode &&
      (!isValidCommentComposeAuthorName(authorName) ||
        !hasMinCommentComposePasswordLength(password))
    ) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        authorName: isPresetAuthorMode ? presetAuthorName : authorName.trim(),
        password: isPresetAuthorMode ? '' : normalizeCommentComposePassword(password),
        authorBlogUrl: isPresetAuthorMode ? '' : authorBlogUrl.trim(),
        isSecret,
        content: content.trim(),
      });
      setContent('');
      setPassword('');
    } finally {
      setIsSubmitting(false);
    }
  }, [
    authorBlogUrl,
    authorName,
    content,
    isPresetAuthorMode,
    isSecret,
    onSubmit,
    password,
    presetAuthorName,
  ]);

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    if (!isValidCommentComposeAuthorBlogUrl(authorBlogUrl)) {
      event.preventDefault();
      setAuthorBlogUrlError(authorBlogUrlInvalidMessage);
      return;
    }

    setAuthorBlogUrlError(null);
    if (!event.currentTarget.reportValidity()) {
      event.preventDefault();
      return;
    }
    if (isServerActionMode) return;

    event.preventDefault();
    void submit();
  };

  // Ctrl+Enter 또는 Cmd+Enter로 폼 제출
  const handleTextareaKeyDown = useCallback((event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || (!event.ctrlKey && !event.metaKey)) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }, []);

  const handlePasswordChange = useCallback((value: string) => {
    setPassword(normalizeCommentComposePassword(value));
  }, []);

  const handleAuthorBlogUrlChange = useCallback(
    (value: string) => {
      setAuthorBlogUrl(value);

      if (!authorBlogUrlError) return;
      if (isValidCommentComposeAuthorBlogUrl(value)) {
        setAuthorBlogUrlError(null);
      }
    },
    [authorBlogUrlError],
  );

  useEffect(() => {
    if (!submissionResult?.ok) return;

    setContent('');
    setPassword('');
    setIsSecret(false);
  }, [submissionResult]);

  const composeActions = useMemo(
    () => (
      <CommentComposeActions
        allowSecretToggle={allowSecretToggle}
        showLabels={layout === 'panel'}
        isSecret={isSecret}
        isSubmitting={resolvedIsSubmitting}
        onSecretChange={setIsSecret}
        secretCheckboxId={secretCheckboxId}
        secretLabel={secretLabel}
        submitLabel={submitLabel}
      />
    ),
    [
      allowSecretToggle,
      isSecret,
      layout,
      resolvedIsSubmitting,
      secretCheckboxId,
      secretLabel,
      submitLabel,
    ],
  );

  const topRow = shouldRenderTopRow ? (
    <div className={cx(topRowBaseClass, topRowLayoutClassMap[layout])} data-compose-slot="top-row">
      {!isPresetAuthorMode ? (
        <CommentComposeProfileFields
          authorBlogUrlDescribedBy={authorBlogUrlError ? authorBlogUrlErrorId : undefined}
          authorBlogUrlErrorMessage={authorBlogUrlError}
          authorBlogUrlId={authorBlogUrlId}
          authorBlogUrlLabel={authorBlogUrlLabel}
          authorBlogUrlPlaceholder={authorBlogUrlPlaceholder}
          authorBlogUrlValue={authorBlogUrl}
          authorNameId={authorNameId}
          authorNameLabel={authorNameLabel}
          authorNamePlaceholder={authorNamePlaceholder}
          authorNameValue={authorName}
          onAuthorBlogUrlChange={handleAuthorBlogUrlChange}
          onAuthorNameChange={setAuthorName}
          onPasswordChange={handlePasswordChange}
          passwordId={passwordId}
          passwordLabel={passwordLabel}
          passwordPlaceholder={passwordPlaceholder}
          passwordValue={password}
        />
      ) : null}
      {isReplyPreviewVisible ? (
        <CommentComposeReplyPreview
          onReset={onReplyTargetReset}
          replyPreviewLabel={replyPreviewLabel}
          replyTargetContent={replyTargetContent}
          replyTargetResetLabel={replyTargetResetLabel}
        />
      ) : null}
      {layout === 'embedded' ? composeActions : null}
    </div>
  ) : null;

  return (
    <form
      action={formAction}
      className={cx(formBaseClass, layoutClassMap[layout])}
      data-compose-collapsible={isComposeCollapsible ? 'true' : 'false'}
      data-compose-empty={content ? 'false' : 'true'}
      data-compose-pinned={isComposePinned ? 'true' : 'false'}
      onSubmit={handleSubmit}
      ref={formRef}
    >
      {Object.entries(hiddenFields ?? {}).map(([name, value]) =>
        value ? <input key={name} name={name} type="hidden" value={value} /> : null,
      )}
      {topRow && isFixedLayout ? <div data-compose-slot="reveal">{topRow}</div> : topRow}
      <CommentComposeContentField
        characterCountId={characterCountId}
        characterCountLabel={characterCountLabel}
        charCountText={charCountText}
        contentId={contentId}
        contentLabel={contentLabel}
        contentShortcutHint={contentShortcutHint}
        contentShortcutHintId={contentShortcutHintId}
        onChange={setContent}
        onKeyDown={handleTextareaKeyDown}
        textareaAutoResize={textareaAutoResize}
        textareaRows={textareaRows}
        textPlaceholder={textPlaceholder}
        trailingActions={isFixedLayout ? composeActions : undefined}
        value={content}
      />
      {layout === 'panel' ? composeActions : null}
      {submissionResult?.errorMessage ? (
        <p className={submitErrorClass} role="alert">
          {submissionResult.errorMessage}
        </p>
      ) : null}
    </form>
  );
};

const formBaseClass = css({
  display: 'grid',
  gap: '3',
});

const fixedFormClass = css({
  position: 'fixed',
  left: '0',
  right: '0',
  bottom: '0',
  zIndex: '20',
  borderTop: '[1px solid var(--colors-border)]',
  boxShadow: 'floating',
  backgroundColor: 'surfaceMuted',
  backdropFilter: '[blur(18px) saturate(140%)]',
  pl: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  pr: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  pt: '3',
  pb: '[calc(var(--spacing-4) + env(safe-area-inset-bottom))]',
  display: 'grid',
  gap: '3',
  transition: '[box-shadow 360ms cubic-bezier(0.22, 1, 0.36, 1)]',

  // 펼친 상태가 기본값입니다. `:focus-within`을 모르는 환경에서도 입력은 항상 쓸 수 있어야 합니다.
  '& [data-compose-slot="reveal"]': {
    display: 'grid',
    gridTemplateRows: '[1fr]',
    transition: '[grid-template-rows 360ms cubic-bezier(0.22, 1, 0.36, 1)]',
  },
  '& [data-compose-slot="top-row"]': {
    minHeight: '0',
    overflow: 'hidden',
    // 클립 영역을 4px 넓혀 입력 포커스 링(2px + offset 2px)이 잘리지 않게 합니다.
    m: '-1',
    p: '1',
    transition:
      '[margin 360ms cubic-bezier(0.22, 1, 0.36, 1), padding 360ms cubic-bezier(0.22, 1, 0.36, 1)]',
  },
  '& [data-compose-slot="profile"] > *': {
    opacity: '1',
    transform: '[translateY(0)]',
    transition: '[opacity 240ms ease-out, transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)]',
  },
  '& [data-compose-slot="profile"] > :nth-child(2)': {
    transitionDelay: '[40ms]',
  },
  '& [data-compose-slot="profile"] > :nth-child(3)': {
    transitionDelay: '[80ms]',
  },
  '& [data-compose-slot="content"]': {
    gridTemplateRows: '[auto 1fr]',
    transition:
      '[grid-template-rows 360ms cubic-bezier(0.22, 1, 0.36, 1), row-gap 360ms cubic-bezier(0.22, 1, 0.36, 1), margin-top 360ms cubic-bezier(0.22, 1, 0.36, 1)]',
  },
  '& [data-compose-slot="meta"]': {
    minHeight: '0',
    overflow: 'hidden',
    opacity: '1',
    transition: '[opacity 240ms ease-out 80ms]',
  },

  // 폼 안에 포커스가 없고 본문도 비어 있을 때만 접습니다.
  // display: none이 아니라 높이 0으로 접어 필드가 Tab 순서와 제출 검증의 포커스 대상에 남게 합니다.
  // 그래서 바깥에서 Tab하면 닉네임부터 들어오고, 빈 폼을 제출해도 브라우저가 닉네임에 포커스를 주면서 펼쳐집니다.
  '&[data-compose-collapsible="true"][data-compose-empty="true"]:not([data-compose-pinned="true"]):not(:focus-within)':
    {
      boxShadow: 'md',
      '& [data-compose-slot="reveal"]': {
        gridTemplateRows: '[0fr]',
      },
      '& [data-compose-slot="top-row"]': {
        m: '0',
        p: '0',
        pointerEvents: 'none',
      },
      '& [data-compose-slot="profile"] > *': {
        opacity: '0',
        transform: '[translateY(8px)]',
        // 닫힐 때는 시차 없이 빠르게 사라져야 본문 입력을 가리지 않습니다.
        transition: '[opacity 140ms ease-in, transform 180ms ease-in]',
      },
      '& [data-compose-slot="content"]': {
        gridTemplateRows: '[auto 0fr]',
        rowGap: '0',
        // 높이 0이 된 윗줄 뒤에 남는 폼 gap을 상쇄합니다.
        // 늘어나는(stretch) 윗줄에 음수 margin을 주면 오히려 그 줄이 gap만큼 커지므로, auto 높이인 본문 줄에서 당깁니다.
        marginTop: '[calc(-1 * var(--spacing-3))]',
      },
      '& [data-compose-slot="meta"]': {
        opacity: '0',
        transition: '[opacity 120ms ease-in]',
      },
    },

  _motionReduce: {
    transition: '[none]',
    '& [data-compose-slot]': {
      transition: '[none]',
    },
    '& [data-compose-slot="profile"] > *': {
      transform: '[none]',
      transition: '[none]',
    },
  },

  _desktopUp: {
    left: '[50%]',
    right: '[auto]',
    width: '[calc(100vw - 2.5rem - var(--app-scrollbar-size, 10px))]',
    maxWidth: '[calc(var(--sizes-app-frame-max) - var(--app-scrollbar-size, 10px))]',
    transform: '[translateX(calc(-50% - (var(--app-scrollbar-size, 10px) / 2)))]',
    borderBottomLeftRadius: '[var(--app-frame-radius, 2rem)]',
    borderBottomRightRadius: '[var(--app-frame-radius, 2rem)]',
  },
});

const embeddedFormClass = css({
  position: 'static',
  width: 'full',
});

/* 패널은 데스크톱에서도 좁습니다. 본문 아래에 전송을 두고 선택 입력은 한 줄을 씁니다. */
const panelFormClass = css({
  width: 'full',
  minWidth: '0',
  gridTemplateColumns: '[minmax(0, 1fr)]',
  '& [data-compose-slot="profile"]': {
    minWidth: '0',
    gridTemplateColumns: '[repeat(2, minmax(0, 1fr))]',
    '& > label:last-child': { gridColumn: '[1 / -1]' },
  },
  '& [data-compose-slot="meta"]': { fontSize: 'xs' },
  '& input:not([type="checkbox"]), & textarea': {
    backgroundColor: 'surface',
    borderRadius: 'xl',
    minWidth: '0',
    fontSize: 'md',
  },
});

const topRowBaseClass = css({
  display: 'flex',
  gap: '3',
  justifyContent: 'space-between',
});

const fixedTopRowClass = css({
  alignItems: 'center',
});

const embeddedTopRowClass = css({
  alignItems: 'flex-start',
});

const layoutClassMap: Record<CommentComposeFormLayout, string> = {
  embedded: embeddedFormClass,
  fixed: fixedFormClass,
  panel: panelFormClass,
};

const topRowLayoutClassMap: Record<CommentComposeFormLayout, string> = {
  embedded: embeddedTopRowClass,
  fixed: fixedTopRowClass,
  panel: embeddedTopRowClass,
};

const submitErrorClass = css({
  m: '0',
  color: 'error',
  fontSize: 'sm',
});
