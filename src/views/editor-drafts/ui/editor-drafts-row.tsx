'use client';

import Link from 'next/link';
import React from 'react';
import { css } from 'styled-system/css';

import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';
import { buildDraftContinueHref } from '@/entities/editor/model/build-draft-continue-href';
import { formatKoreanDateTime } from '@/shared/lib/date/format-korean-date-time';
import { AdminRow, adminRowLinkClass } from '@/shared/ui/admin-list/admin-list';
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
        <Link className={adminRowLinkClass} href={continueHref} prefetch={false}>
          {item.title}
          <LinkPendingMark />
        </Link>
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

const iconClass = css({ '& [stroke]': { color: 'muted', strokeWidth: '[1.75]' } });
