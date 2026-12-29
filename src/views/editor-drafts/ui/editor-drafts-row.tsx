'use client';

import React from 'react';
import { css } from 'styled-system/css';

import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';
import { buildDraftContinueHref } from '@/entities/editor/model/build-draft-continue-href';
import { formatKoreanDateTime } from '@/shared/lib/date/format-korean-date-time';
import { AdminRow, adminRowLinkClass } from '@/shared/ui/admin-list/admin-list';
import { AppLink } from '@/shared/ui/app-link/app-link';
import { IconButton } from '@/shared/ui/icon-button/icon-button';
import {
  type AppIconComponent,
  ContentIcon,
  ProfileIcon,
  ProjectIcon,
  TrashIcon,
} from '@/shared/ui/icons/app-icons';
import { LinkPendingMark } from '@/shared/ui/link-pending/link-pending';

type DraftRowProps = {
  isPending: boolean;
  item: EditorDraftSummary;
  onDeleteDraft?: (item: EditorDraftSummary) => Promise<void> | void;
};

const CONTENT_TYPES: Record<
  EditorDraftSummary['contentType'],
  { Icon: AppIconComponent; label: string }
> = {
  article: { Icon: ContentIcon, label: '아티클' },
  project: { Icon: ProjectIcon, label: '프로젝트' },
  resume: { Icon: ProfileIcon, label: '이력서' },
};

/**
 * draft 한 줄을 렌더링합니다. 제목을 누르면 이어서 씁니다.
 * pending 여부가 바뀐 row만 다시 그릴 수 있도록 분리합니다.
 */
const DraftRowBase = ({ isPending, item, onDeleteDraft }: DraftRowProps) => {
  const continueHref = buildDraftContinueHref(item);
  const { Icon, label } = CONTENT_TYPES[item.contentType];

  return (
    <AdminRow
      isDimmed={isPending}
      media={<Icon aria-label={label} className={iconClass} color="current" size={18} />}
      meta={isPending ? '삭제하는 중' : formatKoreanDateTime(item.updatedAt)}
      title={
        <span className={titleRowClass}>
          <span className={titleLinkWrapClass}>
            <AppLink className={adminRowLinkClass} href={continueHref} prefetch={false}>
              {item.title}
              <LinkPendingMark href={continueHref} />
            </AppLink>
          </span>
          {/* contentId가 있으면 이미 발행된 글을 고치는 중입니다. 새 글과 헷갈리지 않게 표시합니다. */}
          {item.contentId ? <span className={editingBadgeClass}>수정 중</span> : null}
        </span>
      }
    >
      {onDeleteDraft ? (
        <IconButton
          disabled={isPending}
          label={`${item.title} 삭제`}
          onClick={() => void onDeleteDraft(item)}
          size="sm"
        >
          <TrashIcon aria-hidden color="current" data-small />
        </IconButton>
      ) : null}
    </AdminRow>
  );
};

DraftRowBase.displayName = 'DraftRow';

export const DraftRow = React.memo(DraftRowBase);

const titleRowClass = css({ display: 'flex', alignItems: 'center', gap: '2', minWidth: '0' });

// 링크는 남는 자리를 모두 차지하므로 글자 길이만큼만 차지하는 칸에 넣어, 배지가 제목 바로 뒤에 붙게 합니다.
const titleLinkWrapClass = css({ flex: '[0 1 auto]', minWidth: '0' });

// 제목이 말줄임표로 줄어도 배지는 남도록 줄지 않게 둡니다.
const editingBadgeClass = css({
  flex: 'none',
  px: '2',
  borderRadius: 'md',
  bg: 'surfaceMuted',
  color: 'muted',
  fontSize: 'xs',
  lineHeight: '[1.5rem]',
  whiteSpace: 'nowrap',
});

const iconClass = css({ '& [stroke]': { color: 'muted', strokeWidth: '[1.75]' } });
