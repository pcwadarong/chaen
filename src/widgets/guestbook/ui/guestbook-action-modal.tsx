'use client';

import React from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { Button } from '@/shared/ui/button/button';
import { Input } from '@/shared/ui/input/input';
import { Modal } from '@/shared/ui/modal/modal';
import { Textarea } from '@/shared/ui/textarea/textarea';
import type { useGuestbookBoard } from '@/widgets/guestbook/model/use-guestbook-board';

const ACTION_MODAL_TITLE_ID = 'guestbook-action-modal-title';
const ACTION_MODAL_DESCRIPTION_ID = 'guestbook-action-modal-description';

type GuestbookActionModalProps = {
  isOpen: boolean;
  modal: ReturnType<typeof useGuestbookBoard>['actionModal'];
};

/** 글을 고치거나 지우는 창입니다. 방문자에게는 글을 쓸 때 정한 비밀번호를 묻습니다. */
export const GuestbookActionModal = ({ isOpen, modal }: GuestbookActionModalProps) => {
  const t = useTranslations('Guest');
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
    setModalContent,
    setModalError,
    setModalPassword,
    shouldHideModalPassword,
  } = modal;

  return (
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
      isOpen={isOpen}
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
  );
};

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
