'use client';

import React from 'react';

import {
  WORK_HALL_IDS,
  WORK_HALL_LABELS,
  type WorkHallId,
} from '@/features/manage-gallery/model/works';
import { AdminTabs } from '@/shared/ui/admin-tabs/admin-tabs';

type WorksBarProps = {
  countByHall: Readonly<Record<WorkHallId, number>>;
  hallId: WorkHallId | null;
  onChange: (hallId: WorkHallId | null) => void;
};

const ALL = 'all';

/**
 * 전체 또는 한 관의 작품만 골라 보는 목록입니다. 작품 수는 보고 있는 관에만 붙입니다.
 */
export const WorksBar = ({ countByHall, hallId, onChange }: WorksBarProps) => {
  const total = WORK_HALL_IDS.reduce((sum, id) => sum + countByHall[id], 0);

  return (
    <AdminTabs
      label="보는 관"
      onChange={value => onChange(value === ALL ? null : value)}
      options={[
        { count: hallId ? undefined : total, label: '전체', value: ALL },
        ...WORK_HALL_IDS.map(id => ({
          count: id === hallId ? countByHall[id] : undefined,
          label: WORK_HALL_LABELS[id],
          value: id,
        })),
      ]}
      value={hallId ?? ALL}
    />
  );
};
