'use client';

import React, { useState } from 'react';
import { css } from 'styled-system/css';

import { moveItem } from '@/features/manage-gallery/model/move-item';
import {
  type GalleryWork,
  getWorkLabel,
  type WorkHallId,
} from '@/features/manage-gallery/model/works';
import { type WorkMenuAction, WorkTile } from '@/widgets/admin-gallery/ui/work-tile';

type WorkGridProps = {
  /** 한 관만 볼 때만 순서를 바꿀 수 있습니다. 전체에서는 관이 섞여 순서의 뜻이 없습니다. */
  hallId: WorkHallId | null;
  getMenuActions: (work: GalleryWork) => WorkMenuAction[];
  onOpen: (id: string) => void;
  onReorder: (hallId: WorkHallId, ids: string[]) => void;
  onToggleSelect: (id: string) => void;
  selectedIds: ReadonlySet<string> | null;
  works: readonly GalleryWork[];
  worksInView: readonly GalleryWork[];
};

const DEFAULT_ASPECT = 4 / 3;
/** 화면을 오가도 사진의 비율을 다시 재지 않아 배치가 흔들리지 않습니다. */
const measuredAspects = new Map<string, number>();

/**
 * 작품을 원래 비율로 빈틈없이 늘어놓습니다.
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
  const [, setMeasureCount] = useState(0);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const ids = worksInView.map(({ id }) => id);

  /**
   * 크기를 모르던 사진의 비율을 기억하고 다시 배치합니다.
   */
  const measure = (id: string, aspect: number) => {
    if (measuredAspects.get(id) === aspect) return;

    measuredAspects.set(id, aspect);
    setMeasureCount(count => count + 1);
  };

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
        const orderActions: WorkMenuAction[] = hallId
          ? [
              ...(index > 0 ? [{ label: '앞으로', onSelect: () => move(index, index - 1) }] : []),
              ...(index < ids.length - 1
                ? [{ label: '뒤로', onSelect: () => move(index, index + 1) }]
                : []),
            ]
          : [];

        return (
          <WorkTile
            aspect={work.aspect ?? measuredAspects.get(work.id) ?? DEFAULT_ASPECT}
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
            onMeasure={aspect => {
              if (work.aspect === null) measure(work.id, aspect);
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
  display: 'flex',
  flexWrap: 'wrap',
  gap: '2.5',
  listStyle: 'none',
  // 마지막 줄이 화면 너비만큼 커지지 않게 남는 자리를 채웁니다.
  _after: { content: '""', flexGrow: '[999999]', flexBasis: '0' },
  _mobileLargeDown: { gap: '1.5' },
});
