'use client';

import React, {
  type FormHTMLAttributes,
  type SyntheticEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import type { ActionResult } from '@/shared/lib/action/action-result';
import {
  isValidCommentComposeAuthorBlogUrl,
  normalizeCommentComposePassword,
} from '@/shared/lib/comment-compose';
import { CommentComposeReplyPreview } from '@/shared/ui/comment-compose/comment-compose-reply-preview';
import { ArrowUpIcon, LinkIcon, LockIcon, LockOpenIcon } from '@/shared/ui/icons/app-icons';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { Textarea } from '@/shared/ui/textarea/textarea';
import { XButton } from '@/shared/ui/x-button/x-button';

/** 블로그 댓글창과 같은 이름을 써서, 한쪽에 적은 닉네임과 홈페이지를 다른 쪽에서도 다시 씁니다. */
const PROFILE_KEY = 'guestbook_profile_v1';
const MAX_LENGTH = 3000;
/** 남은 글자가 이만큼 줄면 글자 수를 보여 줍니다. */
const COUNT_FROM = MAX_LENGTH - 300;

type GuestbookNoteFormProps = {
  className?: string;
  /** 창을 열 때 본문에 커서를 두려면 넘깁니다. */
  contentRef?: React.RefObject<HTMLTextAreaElement | null>;
  /** 쓰고 있는 글에 따라 본문의 글씨를 바꾸려면 넘깁니다. */
  pickContentClass?: (content: string) => string | undefined;
  formAction: FormHTMLAttributes<HTMLFormElement>['action'];
  /** 함께 보낼 값입니다. 비어 있으면 보내지 않습니다. */
  hiddenFields?: Record<string, string | null>;
  /** 관리자는 이름과 비밀번호 없이 본문만 씁니다. */
  isAdmin?: boolean;
  /** 접지 않고 늘 펼쳐 둡니다. 쪽지를 쓰려고 따로 연 자리에서 씁니다. */
  isExpanded?: boolean;
  isSubmitting?: boolean;
  onReplyTargetReset?: () => void;
  /** 답할 글입니다. 있으면 폼을 펼치고 커서를 옮깁니다. */
  replyTargetContent?: string | null;
  submissionResult?: ActionResult<unknown> | null;
};

/** 다음에 다시 적지 않게 기억해 둔 닉네임과 홈페이지입니다. */
const readProfile = () => {
  try {
    const { authorBlogUrl, authorName } = JSON.parse(
      window.localStorage.getItem(PROFILE_KEY) ?? '{}',
    ) as Record<string, unknown>;

    return {
      authorBlogUrl: typeof authorBlogUrl === 'string' ? authorBlogUrl : '',
      authorName: typeof authorName === 'string' ? authorName : '',
    };
  } catch {
    return { authorBlogUrl: '', authorName: '' };
  }
};

const writeProfile = (profile: { authorBlogUrl: string; authorName: string }) => {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // 저장하지 못하면 다음에 다시 적습니다.
  }
};

/**
 * 방명록에 남기는 쪽지입니다. 평소에는 한 줄이고, 누르면 본문 아래에 닉네임과 비밀번호를 적는 쪽지로 펼쳐집니다.
 * 접고 펼치는 일은 CSS의 `:focus-within`이 합니다. 화면이 그려진 직후 스크립트를 받기 전에도 쓸 수 있습니다.
 */
export const GuestbookNoteForm = ({
  className,
  contentRef: outerContentRef,
  formAction,
  hiddenFields = {},
  isAdmin = false,
  isExpanded = false,
  isSubmitting = false,
  onReplyTargetReset,
  pickContentClass,
  replyTargetContent = null,
  submissionResult,
}: GuestbookNoteFormProps) => {
  const t = useTranslations('Guest');
  const formRef = useRef<HTMLFormElement>(null);
  const innerContentRef = useRef<HTMLTextAreaElement>(null);
  const contentRef = outerContentRef ?? innerContentRef;
  const urlRef = useRef<HTMLInputElement>(null);
  const urlButtonRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [authorName, setAuthorName] = useState('');
  const [authorBlogUrl, setAuthorBlogUrl] = useState('');
  const [content, setContent] = useState('');
  const [password, setPassword] = useState('');
  const [isSecret, setIsSecret] = useState(false);
  const [isUrlOpen, setIsUrlOpen] = useState(false);
  const [isUrlInvalid, setIsUrlInvalid] = useState(false);
  /** 한 번 보인 안내는 두어, 전송을 누르는 순간 버튼이 움직이지 않게 합니다. */
  const [isPasswordHintShown, setIsPasswordHintShown] = useState(false);
  const isReply = replyTargetContent !== null;

  useEffect(() => {
    const profile = readProfile();
    // 불러오기 전에 이미 적은 것은 지우지 않습니다.
    setAuthorName(current => current || profile.authorName);
    setAuthorBlogUrl(current => current || profile.authorBlogUrl);
    setIsUrlOpen(profile.authorBlogUrl !== '');
  }, []);

  useEffect(() => {
    if (isReply) contentRef.current?.focus();
  }, [contentRef, isReply, replyTargetContent]);

  useEffect(() => {
    if (!submissionResult?.ok) return;

    setContent('');
    setPassword('');
    setIsSecret(false);
    setIsPasswordHintShown(false);
    // 다 쓴 쪽지는 다시 한 줄로 접힙니다.
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && formRef.current?.contains(focused)) focused.blur();
  }, [submissionResult]);

  /** 홈페이지 줄을 열고 커서를 옮깁니다. */
  const openUrl = () => {
    setIsUrlOpen(true);
    // 줄이 그려진 다음에 옮깁니다.
    window.requestAnimationFrame(() => urlRef.current?.focus());
  };

  /** 적은 주소를 지우고 줄을 닫습니다. */
  const closeUrl = () => {
    setAuthorBlogUrl('');
    setIsUrlInvalid(false);
    setIsUrlOpen(false);
    writeProfile({ authorBlogUrl: '', authorName });
    urlButtonRef.current?.focus();
  };

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    if (!isAdmin && !isValidCommentComposeAuthorBlogUrl(authorBlogUrl)) {
      event.preventDefault();
      setIsUrlInvalid(true);
      urlRef.current?.focus();
      return;
    }
    if (!isAdmin) writeProfile({ authorBlogUrl: authorBlogUrl.trim(), authorName });
  };

  return (
    <form
      action={formAction}
      className={cx(formClass, className)}
      data-note-empty={content === ''}
      data-note-pinned={isExpanded || isReply || isUrlInvalid}
      onSubmit={handleSubmit}
      ref={formRef}
    >
      {Object.entries(hiddenFields).map(([name, value]) =>
        value ? <input key={name} name={name} type="hidden" value={value} /> : null,
      )}
      {isReply ? (
        <CommentComposeReplyPreview
          onReset={onReplyTargetReset}
          replyPreviewLabel={t('composeReplyPreviewLabel')}
          replyTargetContent={replyTargetContent}
          replyTargetResetLabel={t('replyTargetResetLabel')}
        />
      ) : null}
      <Textarea
        aria-describedby={`${id}-shortcut ${id}-count`}
        aria-label={t('composeContentLabel')}
        className={cx(contentClass, pickContentClass?.(content))}
        maxLength={MAX_LENGTH}
        name="content"
        onChange={event => setContent(event.target.value)}
        onKeyDown={event => {
          if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
          event.preventDefault();
          if (!isSubmitting) event.currentTarget.form?.requestSubmit();
        }}
        placeholder={t('composePlaceholder')}
        ref={contentRef}
        required
        value={content}
      />
      <span className={srOnlyClass} id={`${id}-shortcut`}>
        {t('composeContentShortcutHint')}
      </span>
      {/* 숨길 때도 높이만 0으로 접어, Tab으로 들어올 수 있고 빈 칸을 제출하면 그 칸이 열립니다. */}
      <div className={revealClass} data-note-reveal="">
        <div className={restClass} data-note-rest="">
          <p
            aria-label={`${t('composeCharacterCountLabel')} ${content.length}/${MAX_LENGTH}`}
            aria-live="polite"
            className={countClass}
            hidden={content.length < COUNT_FROM}
            id={`${id}-count`}
          >
            {content.length}/{MAX_LENGTH}
          </p>
          {!isAdmin && isUrlOpen ? (
            <div className={urlRowClass}>
              <LinkIcon aria-hidden color="current" size="sm" />
              <input
                aria-describedby={isUrlInvalid ? `${id}-url-error` : undefined}
                aria-invalid={isUrlInvalid || undefined}
                aria-label={t('composeAuthorBlogUrlLabel')}
                autoComplete="url"
                className={fieldClass}
                inputMode="url"
                name="authorBlogUrl"
                onChange={event => {
                  setAuthorBlogUrl(event.target.value);
                  if (isValidCommentComposeAuthorBlogUrl(event.target.value))
                    setIsUrlInvalid(false);
                }}
                placeholder={t('composeAuthorBlogUrlPlaceholder')}
                ref={urlRef}
                value={authorBlogUrl}
              />
              <XButton
                ariaLabel={t('composeAuthorBlogUrlClear')}
                className={clearClass}
                glyphClassName={clearGlyphClass}
                onClick={closeUrl}
              />
            </div>
          ) : null}
          {isUrlInvalid ? (
            <p className={errorClass} id={`${id}-url-error`} role="alert">
              {t('composeAuthorBlogUrlInvalid')}
            </p>
          ) : null}
          <div className={signClass} data-admin={isAdmin}>
            {isAdmin ? null : (
              <>
                <input
                  aria-label={t('composeAuthorNameLabel')}
                  autoComplete="nickname"
                  className={cx(fieldClass, nameClass)}
                  name="authorName"
                  onChange={event => setAuthorName(event.target.value)}
                  placeholder={t('composeAuthorNameLabel')}
                  required
                  value={authorName}
                />
                <input
                  aria-describedby={`${id}-password`}
                  aria-label={t('composePasswordLabel')}
                  autoComplete="new-password"
                  className={cx(fieldClass, passwordClass)}
                  minLength={4}
                  name="password"
                  onChange={event =>
                    setPassword(normalizeCommentComposePassword(event.target.value))
                  }
                  onFocus={() => setIsPasswordHintShown(true)}
                  placeholder={t('composePasswordLabel')}
                  required
                  type="password"
                  value={password}
                />
              </>
            )}
            <div className={toolsClass}>
              {isAdmin ? null : (
                <>
                  <button
                    aria-label={t('composeAuthorBlogUrlOpen')}
                    aria-pressed={isUrlOpen}
                    className={toolClass}
                    onClick={() => {
                      if (isUrlOpen && authorBlogUrl === '') closeUrl();
                      else openUrl();
                    }}
                    ref={urlButtonRef}
                    title={t('composeAuthorBlogUrlOpen')}
                    type="button"
                  >
                    <LinkIcon aria-hidden color="current" size="md" />
                  </button>
                  <label className={toolClass} title={t('composeSecret')}>
                    <input
                      aria-label={t('composeSecret')}
                      checked={isSecret}
                      className={secretInputClass}
                      name="isSecret"
                      onChange={event => setIsSecret(event.target.checked)}
                      type="checkbox"
                    />
                    {isSecret ? (
                      <>
                        <LockIcon aria-hidden color="current" size="md" />
                        <span aria-hidden="true">{t('secretLabel')}</span>
                      </>
                    ) : (
                      <LockOpenIcon aria-hidden color="current" size="md" />
                    )}
                  </label>
                </>
              )}
              <button
                aria-label={t('submit')}
                className={submitClass}
                disabled={isSubmitting}
                title={t('submit')}
                type="submit"
              >
                <ArrowUpIcon aria-hidden color="current" size="md" />
              </button>
            </div>
          </div>
          {isAdmin ? null : (
            <p className={isPasswordHintShown ? hintClass : srOnlyClass} id={`${id}-password`}>
              {t(isSecret ? 'composePasswordSecretHint' : 'composePasswordHint')}
            </p>
          )}
          {submissionResult?.errorMessage ? (
            <p className={errorClass} role="alert">
              {submissionResult.errorMessage}
            </p>
          ) : null}
        </div>
      </div>
    </form>
  );
};

/* 자리가 좁으면 도구가 다음 줄로 내려가도록, 화면이 아니라 쪽지의 폭을 봅니다. */
const formClass = css({
  containerType: 'inline-size',
  px: '4',
  py: '3',
  borderRadius: '3xl',
  backgroundColor: 'surfaceMuted',
  transition: '[box-shadow 200ms ease-out]',
  _focusWithin: { boxShadow: '[0 0 0 1.5px var(--colors-border-strong)]' },
  '&[data-note-empty="true"][data-note-pinned="false"]:not(:focus-within) [data-note-reveal]': {
    gridTemplateRows: '[0fr]',
    opacity: '0',
  },
  // 접힌 동안에는 안 보이는 버튼이 눌리지 않습니다.
  '&[data-note-empty="true"][data-note-pinned="false"]:not(:focus-within) [data-note-rest]': {
    pointerEvents: 'none',
  },
  _motionReduce: { transition: '[none]', '& [data-note-reveal]': { transition: '[none]' } },
});

const revealClass = css({
  display: 'grid',
  gridTemplateRows: '[1fr]',
  opacity: '1',
  transition: '[grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease-out]',
});

/* 초점선이 잘리지 않게 옆으로 조금 넓혀 자릅니다. */
const restClass = css({ minHeight: '0', overflow: 'hidden', mx: '-2', px: '2' });

// 접힌 영역의 가장자리나 옆 입력란이 초점선을 가리지 않게 안쪽에 그립니다.
const fieldFocus = {
  outline: '[2px solid var(--colors-focus-ring)]',
  outlineOffset: '[-2px]',
} as const;

const contentClass = css({
  '&&': {
    display: 'block',
    p: '0',
    border: 'none',
    borderRadius: '[0]',
    maxHeight: '[40dvh]',
    overflowY: 'auto',
    fontSize: 'md',
    lineHeight: 'relaxed',
    _focusVisible: fieldFocus,
  },
});

const fieldStyle = {
  minWidth: '0',
  minHeight: '10',
  backgroundColor: 'transparent',
  color: 'text',
  fontSize: 'md',
  _focusVisible: fieldFocus,
  _placeholder: { color: 'muted' },
} as const;
const fieldClass = css(fieldStyle, { flex: '1' });

const urlRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2',
  mt: '3',
  borderTop: '[1px solid var(--colors-border)]',
  color: 'muted',
  _focusWithin: { borderTopColor: 'primary' },
});

const clearClass = css({ '&&': { width: '10', p: '0', color: 'muted' } });
const clearGlyphClass = css({ '&&': { fontSize: '2xl' } });

const signClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  mt: '3',
  pt: '1.5',
  borderTop: '[1px solid var(--colors-border)]',
  _focusWithin: { borderTopColor: 'borderStrong' },
});

const nameClass = css({ pr: '3', fontWeight: 'semibold' });
const passwordClass = css({
  pl: '3',
  borderLeft: '[1px solid var(--colors-border)]',
  borderRadius: '[0]',
});

const toolsClass = css({
  display: 'flex',
  alignItems: 'center',
  flex: '[1 0 100%]',
  ml: '-2',
  '[data-admin="true"] > &': { ml: 'auto', flex: '[0 0 auto]' },
  '@container (min-width: 30rem)': { flex: '[0 0 auto]', ml: '2' },
});

const toolClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '1.5',
  minWidth: '10',
  height: '10',
  px: '2.5',
  borderRadius: 'full',
  color: 'muted',
  fontSize: 'sm',
  fontWeight: 'semibold',
  cursor: 'pointer',
  position: 'relative',
  transition: '[background-color 160ms ease-out, color 160ms ease-out]',
  '@media (hover: hover)': { _hover: { color: 'text' } },
  '&[aria-pressed="true"], &:has(:checked)': {
    backgroundColor: 'primarySubtle',
    color: 'primary',
  },
  '&:focus-visible, &:has(:focus-visible)': {
    outline: '[2px solid var(--colors-focus-ring)]',
    outlineOffset: '[-2px]',
  },
});

/* 보이는 버튼 전체가 눌리도록 투명하게 덮습니다. */
const secretInputClass = css({
  position: 'absolute',
  inset: '0',
  width: 'full',
  height: 'full',
  opacity: '0',
  cursor: 'pointer',
});

const submitClass = css({
  display: 'grid',
  placeItems: 'center',
  flexShrink: '0',
  width: '10',
  height: '10',
  ml: 'auto',
  borderRadius: 'full',
  backgroundColor: 'text',
  color: 'surface',
  cursor: 'pointer',
  transition: '[scale 120ms ease-out]',
  '@container (min-width: 30rem)': { ml: '2' },
  _active: { scale: '[0.94]' },
  _disabled: { opacity: '0.48', cursor: 'not-allowed' },
  _focusVisible: {
    outline: '[2px solid var(--colors-focus-ring)]',
    outlineOffset: '[-2px]',
    boxShadow: '[inset 0 0 0 4px var(--colors-surface)]',
  },
  _motionReduce: { transition: '[none]' },
});

const countClass = css({
  color: 'muted',
  fontSize: 'xs',
  textAlign: 'end',
  '&[hidden]': { display: 'none' },
});

const hintClass = css({ pt: '1', color: 'muted', fontSize: 'sm', wordBreak: 'keep-all' });
const errorClass = css({ pt: '1', color: 'error', fontSize: 'sm' });
