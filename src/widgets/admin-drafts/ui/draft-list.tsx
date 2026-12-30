'use client';

import React from 'react';

import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';
import { adminEmptyClass, AdminList } from '@/shared/ui/admin-list/admin-list';
import { DraftRow } from '@/widgets/admin-drafts/ui/draft-row';

type DraftListProps = {
  items: readonly EditorDraftSummary[];
  onDelete: (item: EditorDraftSummary) => Promise<void>;
  pendingDraftId: string | null;
};

/**
 * 쓰다 만 글의 목록입니다. 제목을 누르면 이어서 씁니다.
 */
export const DraftList = ({ items, onDelete, pendingDraftId }: DraftListProps) =>
  items.length > 0 ? (
    <AdminList label="임시저장">
      {items.map(item => (
        <DraftRow
          isPending={pendingDraftId === item.id}
          item={item}
          key={item.id}
          onDeleteDraft={onDelete}
        />
      ))}
    </AdminList>
  ) : (
    <p className={adminEmptyClass}>쓰다 만 글이 없어요</p>
  );
