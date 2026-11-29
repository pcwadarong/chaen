'use client';

import React, { type FormEvent, useState } from 'react';
import { css } from 'styled-system/css';

import { isTicketExpired } from '@/entities/gallery/lib/ticket-expiry';
import type { GalleryTicket } from '@/entities/gallery/model/schema';
import { getKoreanDate } from '@/features/manage-gallery/model/ticket-status';
import { Button } from '@/shared/ui/button/button';
import { Modal } from '@/shared/ui/modal/modal';
import { describeGrants } from '@/widgets/admin-gallery/model/describe-ticket';
import { ExpiryField, type ExpiryValue } from '@/widgets/admin-gallery/ui/expiry-field';
import { hintClass } from '@/widgets/admin-gallery/ui/field-styles';

type ReviveModalProps = {
  isPending: boolean;
  onClose: () => void;
  onSubmit: (expiry: ExpiryValue) => void;
  ticket: Pick<GalleryTicket, 'grants' | 'label'>;
};

const DEFAULT_VALID_DAYS = 30;

/**
 * 기한이 지난 코드의 기한만 다시 정하는 창입니다. 코드와 볼 수 있는 작품은 그대로입니다.
 */
export const ReviveModal = ({ isPending, onClose, onSubmit, ticket }: ReviveModalProps) => {
  const [expiry, setExpiry] = useState<ExpiryValue>(() => ({
    expiresOn: getKoreanDate(DEFAULT_VALID_DAYS),
    expiresTime: null,
  }));

  /**
   * 고른 기한을 넘깁니다.
   */
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isPending) onSubmit(expiry);
  };

  return (
    <Modal
      ariaLabel={`${ticket.label} 되살리기`}
      closeAriaLabel="닫기"
      isOpen
      onClose={() => {
        if (!isPending) onClose();
      }}
    >
      <form className={formClass} onSubmit={submit}>
        <div>
          <h2 className={headingClass}>{ticket.label} 되살리기</h2>
          <p className={hintClass}>
            코드는 그대로예요. {describeGrants(ticket.grants) || '볼 수 있는 작품 없음'}
          </p>
        </div>
        <fieldset className={fieldsetClass} disabled={isPending}>
          <ExpiryField onChange={setExpiry} value={expiry} />
        </fieldset>
        <Button
          className={submitClass}
          disabled={isPending || isTicketExpired(expiry)}
          tone="primary"
          type="submit"
          variant="solid"
        >
          {isPending ? '저장하는 중' : '되살리기'}
        </Button>
      </form>
    </Modal>
  );
};

const formClass = css({
  display: 'grid',
  gap: '5',
  width: '[min(24rem, calc(100vw - 2rem))]',
  p: '6',
  background: 'surface',
  color: 'text',
});

const headingClass = css({
  pr: '8',
  mb: '1',
  fontSize: 'xl',
  fontWeight: 'semibold',
  letterSpacing: '[-0.02em]',
});

const fieldsetClass = css({ minWidth: '0', border: 'none', p: '0' });

const submitClass = css({ width: 'full', minHeight: '11' });
