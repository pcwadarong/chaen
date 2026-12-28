'use client';

import { useLocale, useTranslations } from 'next-intl';
import React, { useActionState, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import type { GuestbookThreadItem } from '@/entities/guestbook/model/types';
import { submitGuestbookEntry } from '@/features/guestbook-entry/api/submit-guestbook-entry';
import { initialSubmitGuestbookEntryState } from '@/features/guestbook-entry/model/guestbook-entry-action-state';
import { useBrowseGuestbook } from '@/features/guestbook-entry/model/use-browse-guestbook';
import { useManageGuestbookEntryModal } from '@/features/guestbook-entry/model/use-manage-guestbook-entry-modal';
import type { ActionResult } from '@/shared/lib/action/action-result';
import { useAuth } from '@/shared/providers';
import { Button } from '@/shared/ui/button/button';
import { CommentComposeForm } from '@/shared/ui/comment-compose';
import { EditIcon } from '@/shared/ui/icons/app-icons';
import { Input } from '@/shared/ui/input/input';
import { Modal } from '@/shared/ui/modal/modal';
import { Textarea } from '@/shared/ui/textarea/textarea';
import { type ToastItem, ToastViewport } from '@/shared/ui/toast/toast';
import { GuestbookFeed } from '@/widgets/guestbook/ui/guestbook-feed';
import { VillageLetter } from '@/widgets/guestbook/ui/village-letter';

const createOptimisticId = () =>
  `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const ACTION_MODAL_TITLE_ID = 'guestbook-action-modal-title';
const ACTION_MODAL_DESCRIPTION_ID = 'guestbook-action-modal-description';

type GuestbookBoardProps = {
  /** 마을에서는 목록과 작성 화면이 한 패널을 번갈아 씁니다. */
  variant?: 'page' | 'village';
  initialCursor?: string | null;
  initialItems?: GuestbookThreadItem[];
};

type GuestbookTranslator = (key: string) => string;

const createGuestbookComposeText = (t: GuestbookTranslator) => ({
  authorBlogUrlInvalidMessage: t('composeAuthorBlogUrlInvalid'),
  authorBlogUrlLabel: t('composeAuthorBlogUrlLabel'),
  authorBlogUrlPlaceholder: t('composeAuthorBlogUrlPlaceholder'),
  authorNameLabel: t('composeAuthorNameLabel'),
  authorNamePlaceholder: t('composeAuthorNamePlaceholder'),
  characterCountLabel: t('composeCharacterCountLabel'),
  composeContentLabel: t('composeContentLabel'),
  composeContentShortcutHint: t('composeContentShortcutHint'),
  composePasswordLabel: t('composePasswordLabel'),
  composePasswordPlaceholder: t('composePasswordPlaceholder'),
  composePlaceholder: t('composePlaceholder'),
  composeReplyPreviewLabel: t('composeReplyPreviewLabel'),
  replyTargetResetLabel: t('replyTargetResetLabel'),
  secretLabel: t('secretLabel'),
  submitLabel: t('submit'),
});

type GuestbookComposeText = ReturnType<typeof createGuestbookComposeText>;

type GuestbookComposeSectionProps = {
  isPanel: boolean;
  allowSecretToggle: boolean;
  authorMode: 'manual' | 'preset';
  composeAction: React.FormHTMLAttributes<HTMLFormElement>['action'];
  hiddenFields: {
    locale: string;
    parentId: string | null;
  };
  isComposePending: boolean;
  isReplyMode: boolean;
  onReplyTargetReset: () => void;
  presetAuthorName?: string;
  replyTargetContent: string | null;
  submissionResult: ActionResult<{ entry: unknown }>;
  text: GuestbookComposeText;
};

/**
 * 방명록 하단 작성 폼만 분리해 modal/toast 상태 변화와 렌더 경계를 분리합니다.
 */
const GuestbookComposeSectionBase = ({
  isPanel,
  allowSecretToggle,
  authorMode,
  composeAction,
  hiddenFields,
  isComposePending,
  isReplyMode,
  onReplyTargetReset,
  presetAuthorName,
  replyTargetContent,
  submissionResult,
  text,
}: GuestbookComposeSectionProps) => (
  <CommentComposeForm
    layout={isPanel ? 'panel' : 'fixed'}
    textareaAutoResize={!isPanel}
    textareaRows={isPanel ? 5 : 1}
    allowSecretToggle={allowSecretToggle}
    authorBlogUrlInvalidMessage={text.authorBlogUrlInvalidMessage}
    authorBlogUrlLabel={text.authorBlogUrlLabel}
    authorBlogUrlPlaceholder={text.authorBlogUrlPlaceholder}
    authorMode={authorMode}
    authorNameLabel={text.authorNameLabel}
    authorNamePlaceholder={text.authorNamePlaceholder}
    characterCountLabel={text.characterCountLabel}
    contentLabel={text.composeContentLabel}
    contentShortcutHint={text.composeContentShortcutHint}
    formAction={composeAction}
    hiddenFields={hiddenFields}
    isReplyMode={isReplyMode}
    isSubmittingOverride={isComposePending}
    onReplyTargetReset={onReplyTargetReset}
    passwordLabel={text.composePasswordLabel}
    passwordPlaceholder={text.composePasswordPlaceholder}
    presetAuthorName={presetAuthorName}
    replyPreviewLabel={text.composeReplyPreviewLabel}
    replyTargetContent={replyTargetContent}
    replyTargetResetLabel={text.replyTargetResetLabel}
    secretLabel={text.secretLabel}
    submissionResult={submissionResult}
    submitLabel={text.submitLabel}
    textPlaceholder={text.composePlaceholder}
  />
);

GuestbookComposeSectionBase.displayName = 'GuestbookComposeSection';

const GuestbookComposeSection = React.memo(GuestbookComposeSectionBase);

/**
 * 방명록 목록과 하단 고정 작성폼을 조합하는 위젯입니다.
 */
export const GuestbookBoard = ({
  variant = 'page',
  initialCursor = null,
  initialItems = [],
}: GuestbookBoardProps) => {
  const t = useTranslations('Guest');
  const isPanel = variant === 'village';
  const [isWriting, setIsWriting] = useState(false);
  const writeRef = useRef<HTMLButtonElement>(null);
  const editorRef = useRef<HTMLElement>(null);
  const wasWriting = useRef(false);

  // 열 때는 다이얼로그에 포커스를 맡기고, 목록과 작성 화면을 오갈 때만 옮깁니다.
  useEffect(() => {
    if (isWriting) editorRef.current?.focus();
    else if (wasWriting.current) writeRef.current?.focus();
    wasWriting.current = isWriting;
  }, [isWriting]);
  const locale = useLocale();
  const { isAdmin } = useAuth();
  const {
    applyServerThread,
    applyServerThreadEntry,
    errorMessage,
    hasMore,
    isInitialLoading,
    isLoadingMore,
    items,
    loadMore,
    prependLocalThread,
    removeThreadById,
    retryInitialLoad,
    updateThreadById,
  } = useBrowseGuestbook({
    initialCursor,
    initialItems,
    locale,
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [replyTarget, setReplyTarget] = useState<GuestbookThreadItem | null>(null);
  const [composeState, composeAction, isComposePending] = useActionState(
    submitGuestbookEntry,
    initialSubmitGuestbookEntryState,
  );
  const isInitialComposeRenderRef = useRef(true);
  const lastHandledComposeStateRef = useRef<ActionResult<{ entry: unknown }> | null>(null);

  const pushToast = useCallback((message: string, tone: ToastItem['tone']) => {
    const id = createOptimisticId();
    setToasts(previous => [...previous, { id, message, tone }]);
  }, []);
  const handleReply = useCallback(
    (entry: GuestbookThreadItem) => {
      setReplyTarget(entry);
      if (isPanel) setIsWriting(true);
    },
    [isPanel],
  );
  const handleReplyTargetReset = useCallback(() => {
    setReplyTarget(null);
  }, []);
  const handleToastClose = useCallback((id: string) => {
    setToasts(previous => previous.filter(item => item.id !== id));
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;

    const timers = toasts.map(item =>
      window.setTimeout(() => {
        setToasts(previous => previous.filter(toast => toast.id !== item.id));
      }, 2600),
    );

    return () => {
      timers.forEach(timer => window.clearTimeout(timer));
    };
  }, [toasts]);

  useEffect(() => {
    if (isInitialComposeRenderRef.current) {
      isInitialComposeRenderRef.current = false;
      return;
    }
    if (lastHandledComposeStateRef.current === composeState) return;
    lastHandledComposeStateRef.current = composeState;

    if (!composeState.ok || !composeState.data) {
      if (!composeState.errorMessage) return;

      const errorText = replyTarget && isAdmin ? t('toastReplyError') : t('toastCreateError');
      pushToast(`${errorText} (${composeState.errorMessage})`, 'error');
      return;
    }

    const createdEntry = composeState.data.entry;
    if (createdEntry.parent_id) {
      updateThreadById(createdEntry.parent_id, item => ({
        ...item,
        replies: [...item.replies, createdEntry],
      }));
      pushToast(t('toastReplySuccess'), 'success');
    } else {
      prependLocalThread({
        ...createdEntry,
        replies: [],
      });
      pushToast(t('toastCreateSuccess'), 'success');
    }
    setReplyTarget(null);
    setIsWriting(false);
  }, [composeState, isAdmin, prependLocalThread, pushToast, replyTarget, t, updateThreadById]);

  const modalText = useMemo(
    () => ({
      deleteModalTitle: t('deleteModalTitle'),
      editContentUnchanged: t('editContentUnchanged'),
      editModalTitle: t('editModalTitle'),
      requiredField: t('requiredField'),
      secretVerifyFailed: t('secretVerifyFailed'),
      toastDeleteError: t('toastDeleteError'),
      toastDeleteSuccess: t('toastDeleteSuccess'),
      toastEditError: t('toastEditError'),
      toastEditSuccess: t('toastEditSuccess'),
      toastSecretUnlockRequired: t('toastSecretUnlockRequired'),
    }),
    [t],
  );
  const composeText = useMemo(() => {
    const text = createGuestbookComposeText(t);
    if (isPanel) text.composePlaceholder = t('villagePlaceholder');
    return text;
  }, [isPanel, t]);
  const composeHiddenFields = useMemo(
    () => ({
      locale,
      parentId: isAdmin && replyTarget ? replyTarget.id : null,
    }),
    [isAdmin, locale, replyTarget],
  );

  const {
    closeModal,
    handleConfirmModal,
    isModalSubmitting,
    modalContent,
    modalError,
    modalPassword,
    modalPasswordInputRef,
    modalState,
    modalTextareaRef,
    modalTitle,
    openDeleteModal,
    openDeleteReplyModal,
    openEditModal,
    openEditReplyModal,
    setModalContent,
    setModalError,
    setModalPassword,
    shouldHideModalPassword,
  } = useManageGuestbookEntryModal({
    applyServerThread,
    applyServerThreadEntry,
    isAdmin,
    items,
    pushToast,
    removeThreadById,
    text: modalText,
    updateThreadById,
    locale,
  });

  const isAdminAuthoredActionModalVisible = Boolean(modalState?.entry.is_admin_author) && isAdmin;
  const isNonAdminAuthoredActionModalVisible =
    Boolean(modalState) && !modalState?.entry.is_admin_author;
  const isActionModalVisible =
    isNonAdminAuthoredActionModalVisible || isAdminAuthoredActionModalVisible;

  const feed = (
    <GuestbookFeed
      canReply={isAdmin}
      errorMessage={errorMessage}
      hasMore={hasMore}
      isInitialLoading={isInitialLoading}
      isLoadingMore={isLoadingMore}
      items={items}
      onDeleteReply={openDeleteReplyModal}
      onDelete={openDeleteModal}
      onEditReply={openEditReplyModal}
      onEdit={openEditModal}
      onLoadMore={loadMore}
      onRevealSecretSuccess={applyServerThreadEntry}
      onReply={handleReply}
      onRetry={retryInitialLoad}
    />
  );
  const compose = (
    <GuestbookComposeSection
      isPanel={isPanel}
      allowSecretToggle={!isAdmin}
      authorMode={isAdmin ? 'preset' : 'manual'}
      composeAction={composeAction}
      hiddenFields={composeHiddenFields}
      isComposePending={isComposePending}
      isReplyMode={Boolean(replyTarget && isAdmin)}
      onReplyTargetReset={handleReplyTargetReset}
      presetAuthorName="admin"
      replyTargetContent={isAdmin ? (replyTarget?.content ?? null) : null}
      submissionResult={composeState}
      text={composeText}
    />
  );

  return (
    <div className={isPanel ? panelClass : boardClass}>
      {!isPanel ? (
        <>
          <section className={feedWrapClass}>{feed}</section>
          {compose}
        </>
      ) : isWriting ? (
        <section
          aria-label={t('villageWrite')}
          ref={editorRef}
          tabIndex={-1}
          className={editorClass}
        >
          <header className={editorHeadingClass}>
            <h3>{replyTarget ? t('reply') : t('villageWrite')}</h3>
            <Button
              disabled={isComposePending}
              variant="ghost"
              onClick={() => {
                handleReplyTargetReset();
                setIsWriting(false);
              }}
              type="button"
            >
              {t('cancel')}
            </Button>
          </header>
          {!isAdmin && <p className={hintClass}>{t('description')}</p>}
          {compose}
        </section>
      ) : (
        <>
          <section className={notesClass} aria-label={t('villageTitle')} tabIndex={0}>
            {items.length === 0 && !hasMore && !isInitialLoading && !errorMessage ? (
              <div className={emptyClass}>
                <VillageLetter />
                <strong>{t('villageEmpty')}</strong>
                <p className={hintClass}>{t('villageFirst')}</p>
              </div>
            ) : (
              feed
            )}
          </section>
          <footer className={footerClass}>
            <button
              type="button"
              ref={writeRef}
              className={writeClass}
              onClick={() => setIsWriting(true)}
            >
              <EditIcon aria-hidden color="current" size="lg" />
              {t('villageWrite')}
            </button>
          </footer>
        </>
      )}
      <Modal
        // 삭제 모드일 때만 '정말로 삭제하시겠습니까?' 문구 노출
        ariaDescribedBy={modalState?.mode === 'delete' ? ACTION_MODAL_DESCRIPTION_ID : undefined}
        // 모달이 열리자마자 스크린 리더가 '수정' 또는 '삭제'라는 제목을 읽음
        ariaLabelledBy={ACTION_MODAL_TITLE_ID}
        closeAriaLabel={t('modalCloseAriaLabel')}
        // 수정 모드라면 글을 바로 고칠 수 있게 'textarea'로,
        // 삭제 모드라면 '비밀번호 입력창'으로 포커스
        initialFocusRef={
          modalState?.mode === 'edit'
            ? modalTextareaRef
            : shouldHideModalPassword
              ? undefined
              : modalPasswordInputRef
        }
        // 상태가 null이 아니면 모달 오픈
        isOpen={isActionModalVisible}
        onClose={closeModal}
      >
        <div className={modalBodyClass}>
          <h2 className={modalLeadClass} id={ACTION_MODAL_TITLE_ID}>
            {modalTitle}
          </h2>
          {modalState?.mode === 'edit' ? (
            <Textarea
              aria-label={t('editModalTitle')}
              defaultValue={modalContent}
              key={`${modalState.entry.id}-${modalState.entry.updated_at}-${modalState.mode}`}
              maxLength={3000}
              onChange={event => {
                setModalContent(event.target.value);
                if (modalError) setModalError(null);
              }}
              ref={modalTextareaRef}
              rows={4}
            />
          ) : (
            <p className={modalHintClass} id={ACTION_MODAL_DESCRIPTION_ID}>
              {t('deleteModalHint')}
            </p>
          )}
          {!shouldHideModalPassword ? (
            <Input
              aria-label={t('password')}
              onChange={event => {
                setModalPassword(event.target.value);
                if (modalError) setModalError(null);
              }}
              placeholder={t('password')}
              ref={modalPasswordInputRef}
              required
              type="password"
              value={modalPassword}
            />
          ) : null}
          {modalError ? (
            <p className={modalErrorClass} role="alert">
              {modalError}
            </p>
          ) : null}
          <div className={modalActionsClass}>
            <Button
              disabled={isModalSubmitting}
              onClick={() => void handleConfirmModal()}
              tone="black"
              type="button"
            >
              {modalState?.mode === 'edit' ? t('editConfirm') : t('deleteConfirm')}
            </Button>
          </div>
        </div>
      </Modal>

      <ToastViewport closeLabel={t('close')} items={toasts} onClose={handleToastClose} />
    </div>
  );
};

const boardClass = css({
  width: 'full',
  display: 'grid',
});

const feedWrapClass = css({
  width: 'full',
  // 하단 고정 폼이 가리는 높이는 접힘/펼침·답신·에러에 따라 달라집니다.
  // 실측값(`--comment-compose-fixed-height`)을 쓰고, 측정 전에는 기존 상수를 fallback으로 둡니다.
  pb: '[calc(var(--comment-compose-fixed-height, 18rem) + var(--spacing-6))]',
  display: 'grid',
  gap: '4',
});

const modalBodyClass = css({
  width: '[min(26rem, 90vw)]',
  px: '4',
  pt: '10',
  pb: '4',
  display: 'grid',
  gap: '3',
  backgroundColor: 'surface',
  borderRadius: 'sm',
});

const modalLeadClass = css({
  fontWeight: 'bold',
});

const modalHintClass = css({
  color: 'muted',
  fontSize: 'sm',
});

const modalErrorClass = css({
  color: 'error',
  fontSize: 'sm',
});

const modalActionsClass = css({
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '2',
});

const panelClass = css({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '0',
  flex: '1',
  backgroundImage: '[radial-gradient(#ddcda9 0.055rem, transparent 0.065rem)]',
  backgroundSize: '[1rem 1rem]',
  backgroundPosition: 'center',
});
const scrollStyle = {
  minHeight: '0',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  scrollbarWidth: '[thin]',
  overflowWrap: 'anywhere',
  flex: '1',
  _focusVisible: { outline: '[2px solid #47592b]', outlineOffset: '[-3px]' },
} as const;
const notesClass = css(scrollStyle, {
  display: 'flex',
  flexDirection: 'column',
  px: '5',
  py: '6',
  '& article': { minWidth: '0' },
  '& article article': { paddingTop: '1' },
  '& time': { fontSize: 'xs' },
  _mobileSmallDown: { px: '3.5' },
});
const emptyClass = css({
  display: 'grid',
  justifyItems: 'center',
  gap: '2',
  m: 'auto',
  py: '4',
  textAlign: 'center',
  '& strong': { fontSize: 'lg', fontWeight: 'bold' },
});
const hintClass = css({
  color: 'muted',
  fontSize: 'sm',
  lineHeight: 'relaxed',
  wordBreak: 'keep-all',
});
const footerClass = css({
  p: '4',
  pt: '3.5',
  backgroundColor: '[#fff8e8]',
  borderTop: '[1px dashed #cdb991]',
});
const writeClass = css({
  width: 'full',
  display: 'flex',
  gap: '2',
  alignItems: 'center',
  justifyContent: 'center',
  py: '3',
  px: '4',
  minHeight: '12',
  mb: '1',
  borderRadius: 'full',
  color: '[#fffff2]',
  fontWeight: 'bold',
  backgroundColor: '[#56692f]',
  boxShadow: '[0 0.24rem 0 #36461d,inset 0 2px 0 #829552]',
  cursor: 'pointer',
  _hover: { backgroundColor: '[#475d26]' },
  _active: { translate: '[0 2px]', boxShadow: '[0 0.1rem 0 #36461d]' },
  _focusVisible: { outline: '[2px solid #35461d]', outlineOffset: '[4px]' },
});
const editorClass = css(scrollStyle, {
  display: 'flex',
  flexDirection: 'column',
  gap: '3',
  p: '5',
  backgroundColor: '[#fff8e8]',
  '& button[type="submit"]': {
    color: '[#fffef4]',
    backgroundColor: '[#53682d]',
    borderColor: '[#53682d]',
  },
  _mobileSmallDown: { p: '3.5' },
});
const editorHeadingClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  fontSize: 'lg',
  fontWeight: 'bold',
});
