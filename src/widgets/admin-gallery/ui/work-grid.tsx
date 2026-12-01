'use client';

import React, { useState } from 'react';
import { css } from 'styled-system/css';

import { moveItem } from '@/features/manage-gallery/model/move-item';
import {
  type GalleryWork,
  getWorkLabel,
  type WorkHallId,
} from '@/features/manage-gallery/model/works';
import { ChevronRightIcon } from '@/shared/ui/icons/app-icons';
import type { RowMenuItem } from '@/shared/ui/row-menu/row-menu';
import { WorkTile } from '@/widgets/admin-gallery/ui/work-tile';

type WorkGridProps = {
  /** 한 관만 볼 때만 순서를 바꿀 수 있습니다. 전체에서는 관이 섞여 순서의 뜻이 없습니다. */
  hallId: WorkHallId | null;
  getMenuActions: (work: GalleryWork) => RowMenuItem[];
  onOpen: (id: string) => void;
  onReorder: (hallId: WorkHallId, ids: string[]) => void;
  onToggleSelect: (id: string) => void;
  selectedIds: ReadonlySet<string> | null;
  works: readonly GalleryWork[];
  worksInView: readonly GalleryWork[];
};

/**
 * 작품을 같은 크기의 칸에 늘어놓습니다. 마지막 줄이 덜 차도 칸이 커지지 않습니다.
 */
export const WorkGrid = ({
  getMenuActions,
  hallId,
  onOpen,
  onReorder,
  onToggleSelect,
  selectedIds,
  works,
  worksInView,
}: WorkGridProps) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const ids = worksInView.map(({ id }) => id);

  /**
   * 한 관 안에서 작품의 자리를 옮깁니다.
   */
  const move = (from: number, to: number) => {
    const moved = moveItem(ids, from, to);
    if (hallId && moved !== ids) onReorder(hallId, [...moved]);
  };

  /**
   * 끌던 상태를 모두 지웁니다.
   */
  const endDrag = () => {
    setDraggedId(null);
    setDropTargetId(null);
  };

  return (
    <ul aria-label="작품" className={gridClass}>
      {worksInView.map((work, index) => {
        const orderActions: RowMenuItem[] = hallId
          ? [
              ...(index > 0
                ? [
                    {
                      icon: <ChevronRightIcon aria-hidden className={flipClass} color="current" />,
                      label: '앞으로',
                      onSelect: () => move(index, index - 1),
                    },
                  ]
                : []),
              ...(index < ids.length - 1
                ? [
                    {
                      icon: <ChevronRightIcon aria-hidden color="current" />,
                      label: '뒤로',
                      onSelect: () => move(index, index + 1),
                    },
                  ]
                : []),
            ]
          : [];

        return (
          <WorkTile
            isDragging={draggedId === work.id}
            isDropTarget={dropTargetId === work.id && draggedId !== work.id}
            isSelected={selectedIds?.has(work.id) ?? false}
            isSelecting={selectedIds !== null}
            key={work.id}
            label={getWorkLabel(works, work)}
            menuActions={[...orderActions, ...getMenuActions(work)]}
            onDragEnd={endDrag}
            onDragOver={event => {
              if (!draggedId) return;

              event.preventDefault();
              setDropTargetId(work.id);
            }}
            onDragStart={
              hallId && !selectedIds
                ? event => {
                    event.dataTransfer.effectAllowed = 'move';
                    setDraggedId(work.id);
                  }
                : null
            }
            onDrop={event => {
              if (!draggedId) return;

              event.preventDefault();
              move(ids.indexOf(draggedId), index);
              endDrag();
            }}
            onOpen={() => onOpen(work.id)}
            onSelect={() => onToggleSelect(work.id)}
            showsHall={hallId ? null : work.hallId}
            work={work}
          />
        );
      })}
    </ul>
  );
};

const gridClass = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(auto-fill, minmax(8rem, 1fr))]',
  gap: '4',
  listStyle: 'none',
  _mobileLargeDown: {
    gridTemplateColumns: '[repeat(3, minmax(0, 1fr))]',
    gap: '2',
    // 첫 칸의 메뉴는 오른쪽에 맞추면 화면 밖으로 나가 왼쪽에 맞춥니다.
    '& > li:nth-child(3n + 1) [role="dialog"]': { left: '0', right: '[auto]' },
  },
});

const flipClass = css({ rotate: '[180deg]' });
