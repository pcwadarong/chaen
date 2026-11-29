'use client';

import React, { useState } from 'react';
import { css } from 'styled-system/css';

import { GALLERY_HALL_IDS } from '@/entities/gallery/model/halls';
import type {
  GalleryState,
  GalleryTicket,
  GalleryTicketSettings,
} from '@/entities/gallery/model/schema';
import {
  createTicket,
  deleteTicket,
  reissueTicket,
  updateTicket,
} from '@/features/manage-gallery/api/manage-gallery-actions';
import type {
  AdminGalleryPending,
  RunGalleryAction,
} from '@/features/manage-gallery/model/use-admin-gallery';
import { Button } from '@/shared/ui/button/button';
import { GALLERY_HALL_LABELS } from '@/widgets/admin-gallery/model/hall-labels';
import { PendingButton } from '@/widgets/admin-gallery/ui/pending-button';
import { TicketSettingsForm } from '@/widgets/admin-gallery/ui/ticket-settings-form';

const DEFAULT_VALID_DAYS = 30;

/**
 * 오늘부터 지정한 날수 뒤의 한국 날짜를 `YYYY-MM-DD`로 만듭니다.
 */
const getKoreanDate = (daysLater: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(
    new Date(Date.now() + daysLater * 24 * 60 * 60 * 1000),
  );

/**
 * 코드의 현재 상태를 한 단어로 설명합니다.
 */
const describeStatus = ({ enabled, expiresOn }: GalleryTicket) => {
  if (!enabled) return '꺼짐';
  if (expiresOn && expiresOn < getKoreanDate(0)) return '만료됨';

  return '사용 중';
};

/**
 * 코드로 볼 수 있는 범위를 한 줄로 요약합니다.
 */
const describeGrants = ({ grants }: GalleryTicket) =>
  GALLERY_HALL_IDS.flatMap(hallId => {
    const grant = grants.find(candidate => candidate.hallId === hallId);
    if (!grant) return [];

    return `${GALLERY_HALL_LABELS[hallId]} ${grant.artworkIds ? `${grant.artworkIds.length}점` : '전체'}`;
  }).join(', ');

type AdminGalleryTicketsProps = {
  onNotice: (message: string) => void;
  onRun: RunGalleryAction;
  pending: AdminGalleryPending;
  state: GalleryState;
};

/**
 * 입장 코드를 만들고 전달하고 관리하는 영역입니다.
 */
export const AdminGalleryTickets = ({
  onNotice,
  onRun,
  pending,
  state,
}: AdminGalleryTicketsProps) => {
  const [formKey, setFormKey] = useState(0);

  /**
   * 전달할 내용을 클립보드에 복사합니다.
   */
  const copy = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotice(message);
    } catch {
      onNotice(`복사하지 못했습니다. 직접 복사해주세요: ${text}`);
    }
  };

  /**
   * 새 코드를 만들고 성공하면 폼을 비웁니다.
   */
  const handleCreate = async (settings: GalleryTicketSettings) => {
    if (await onRun('ticket-create', () => createTicket(settings), '코드를 만들었습니다.')) {
      setFormKey(key => key + 1);
    }
  };

  return (
    <section aria-label="입장 코드" className={sectionClass}>
      <h2 className={headingClass}>입장 코드</h2>
      <details className={cardClass}>
        <summary className={summaryClass}>새 코드 만들기</summary>
        <TicketSettingsForm
          artworks={state.artworks}
          initialSettings={{
            enabled: true,
            expiresOn: getKoreanDate(DEFAULT_VALID_DAYS),
            grants: [],
            label: '',
          }}
          actionKey="ticket-create"
          pending={pending}
          key={formKey}
          onSubmit={handleCreate}
          submitLabel="코드 생성"
        />
      </details>
      <ul className={listClass}>
        {state.tickets.map(ticket => {
          const { code, enabled, expiresOn, grants, id, label } = ticket;
          const pageUrl = () => `${window.location.origin}/ko/gallery`;

          return (
            <li className={cardClass} key={id}>
              <h3 className={labelClass}>{label}</h3>
              <p>
                <code className={codeClass}>{code}</code>
              </p>
              <p className={metaClass}>
                {describeStatus(ticket)} · {expiresOn ? `${expiresOn}까지` : '무기한'} ·{' '}
                {describeGrants(ticket)}
              </p>
              <div className={actionsClass}>
                <Button
                  onClick={() =>
                    copy(`${pageUrl()}\n입장 코드: ${code}`, '링크와 코드를 복사했습니다.')
                  }
                  size="sm"
                  tone="black"
                >
                  링크+코드 복사
                </Button>
                <Button
                  onClick={() =>
                    copy(`${pageUrl()}/invite/${code}`, '바로 입장하는 링크를 복사했습니다.')
                  }
                  size="sm"
                >
                  바로 입장 링크 복사
                </Button>
                <PendingButton
                  actionKey={`ticket-toggle:${id}`}
                  pending={pending}
                  onClick={() =>
                    onRun(
                      `ticket-toggle:${id}`,
                      () =>
                        updateTicket({
                          id,
                          settings: { enabled: !enabled, expiresOn, grants, label },
                        }),
                      enabled ? '코드를 껐습니다.' : '코드를 켰습니다.',
                    )
                  }
                  size="sm"
                >
                  {enabled ? '끄기' : '켜기'}
                </PendingButton>
                <PendingButton
                  actionKey={`ticket-reissue:${id}`}
                  pending={pending}
                  onClick={() => {
                    if (window.confirm('이전 코드로 들어온 사람도 모두 나가게 됩니다. 바꿀까요?')) {
                      void onRun(
                        `ticket-reissue:${id}`,
                        () => reissueTicket({ id }),
                        '코드를 새로 만들었습니다.',
                      );
                    }
                  }}
                  size="sm"
                >
                  코드 재발급
                </PendingButton>
                <PendingButton
                  actionKey={`ticket-delete:${id}`}
                  pending={pending}
                  onClick={() => {
                    if (window.confirm(`"${label}" 코드를 삭제할까요?`)) {
                      void onRun(
                        `ticket-delete:${id}`,
                        () => deleteTicket({ id }),
                        '코드를 삭제했습니다.',
                      );
                    }
                  }}
                  size="sm"
                >
                  삭제
                </PendingButton>
              </div>
              <details>
                <summary className={summaryClass}>권한·기간 수정</summary>
                <TicketSettingsForm
                  artworks={state.artworks}
                  initialSettings={{ enabled, expiresOn, grants, label }}
                  actionKey={`ticket-update:${id}`}
                  pending={pending}
                  key={JSON.stringify([enabled, expiresOn, grants, label])}
                  onSubmit={settings =>
                    void onRun(
                      `ticket-update:${id}`,
                      () => updateTicket({ id, settings }),
                      '코드 설정을 저장했습니다.',
                    )
                  }
                  submitLabel="저장"
                />
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const sectionClass = css({ display: 'grid', gap: '4' });

const headingClass = css({ fontSize: 'xl', fontWeight: 'bold' });

const listClass = css({ display: 'grid', gap: '3' });

const cardClass = css({
  display: 'grid',
  gap: '2',
  p: '4',
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: 'border',
  borderRadius: 'xl',
});

const labelClass = css({ fontWeight: 'semibold' });

const codeClass = css({ fontFamily: 'mono', fontSize: 'xl', letterSpacing: 'wider' });

const metaClass = css({ color: 'muted', fontSize: 'sm' });

const actionsClass = css({ display: 'flex', flexWrap: 'wrap', gap: '2' });

const summaryClass = css({ cursor: 'pointer', width: 'fit' });
