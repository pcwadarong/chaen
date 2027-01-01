'use client';

import React, { useState } from 'react';
import { css } from 'styled-system/css';

import type { GalleryTicket } from '@/entities/gallery/model/schema';
import { IconButton } from '@/shared/ui/icon-button/icon-button';
import { CheckIcon, CopyIcon, LinkIcon } from '@/shared/ui/icons/app-icons';
import { Modal } from '@/shared/ui/modal/modal';
import { describeDeadline } from '@/widgets/admin-gallery/model/describe-ticket';

type SendModalProps = {
  onClose: () => void;
  onCopy: (text: string) => Promise<boolean>;
  ticket: Pick<GalleryTicket, 'code' | 'documents' | 'expiresOn' | 'expiresTime' | 'label'>;
};

/**
 * 코드를 받는 사람에게 그대로 보낼 글과 링크를 복사하는 창입니다.
 */
export const SendModal = ({ onClose, onCopy, ticket }: SendModalProps) => {
  const [copied, setCopied] = useState<'link' | 'message' | null>(null);
  const galleryUrl = `${window.location.origin}/ko/gallery`;
  const deadline = describeDeadline(ticket);
  const expiry = deadline && `${deadline} 볼 수 있어요`;
  // 갤러리로 들어온 사람은 이력서 화면에 받기 버튼이 생긴 줄 모릅니다.
  const resumeUrl = ticket.documents && `${window.location.origin}/ko/resume`;

  /**
   * 복사하고, 성공한 쪽의 아이콘만 바꿉니다.
   */
  const copy = async (target: 'link' | 'message', text: string) => {
    if (await onCopy(text)) setCopied(target);
  };

  return (
    <Modal ariaLabel={`${ticket.label}에게 보내기`} closeAriaLabel="닫기" isOpen onClose={onClose}>
      <div className={rootClass}>
        <h2 className={headingClass}>{ticket.label}에게 보내기</h2>
        <div className={messageClass}>
          <p>{galleryUrl.replace(/^https?:\/\//, '')}</p>
          <p>
            입장 코드 <code className={codeClass}>{ticket.code}</code>
          </p>
          {resumeUrl ? (
            <p>이력서와 포트폴리오 받기 {resumeUrl.replace(/^https?:\/\//, '')}</p>
          ) : null}
          {expiry ? <p>{expiry}</p> : null}
          <span className={messageCopyClass}>
            <IconButton
              label="안내 복사"
              onClick={() =>
                copy(
                  'message',
                  [
                    galleryUrl,
                    `입장 코드 ${ticket.code}`,
                    resumeUrl && `이력서와 포트폴리오 받기 ${resumeUrl}`,
                    expiry,
                  ]
                    .filter(Boolean)
                    .join('\n'),
                )
              }
              size="sm"
            >
              {copied === 'message' ? (
                <CheckIcon aria-hidden color="primary" />
              ) : (
                <CopyIcon aria-hidden color="current" />
              )}
            </IconButton>
          </span>
        </div>
        <div className={linkClass}>
          <LinkIcon aria-hidden color="current" />
          <span>코드 없이 바로 들어오는 링크</span>
          <span className={pushClass}>
            <IconButton
              label="링크 복사"
              onClick={() => copy('link', `${galleryUrl}/invite/${ticket.code}`)}
              size="sm"
            >
              {copied === 'link' ? (
                <CheckIcon aria-hidden color="primary" />
              ) : (
                <CopyIcon aria-hidden color="current" />
              )}
            </IconButton>
          </span>
        </div>
      </div>
    </Modal>
  );
};

const rootClass = css({
  display: 'grid',
  gap: '4',
  width: '[min(27.5rem, calc(100vw - 2rem))]',
  p: '6',
  background: 'surface',
  color: 'text',
});

const headingClass = css({
  pr: '8',
  fontSize: 'xl',
  fontWeight: 'semibold',
  letterSpacing: '[-0.02em]',
});

const messageClass = css({
  position: 'relative',
  py: '4',
  pl: '5',
  pr: '12',
  borderRadius: '2xl',
  background: 'surfaceMuted',
  fontSize: 'sm',
  lineHeight: 'loose',
});

const messageCopyClass = css({ position: 'absolute', top: '2.5', right: '2.5' });

const codeClass = css({ fontFamily: 'mono', fontWeight: 'semibold', letterSpacing: 'wide' });

const linkClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2.5',
  minHeight: '10',
  fontSize: 'sm',
  pr: '2.5',
});

const pushClass = css({ ml: 'auto' });
