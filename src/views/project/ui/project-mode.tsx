'use client';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

import type { ProjectListItem } from '@/entities/project/model/types';
import { ProjectLab } from '@/widgets/project-lab';

/** 페이지와 검색 결과에서는 목록을 유지합니다. 연구실에서만 같은 공개 목록을 디스켓에 담습니다. */
export const ProjectMode = ({
  children,
  initialCursor,
  initialItems,
}: {
  children: ReactNode;
  initialCursor: string | null;
  initialItems: ProjectListItem[];
}) => {
  const query = useSearchParams();
  return query.get('lab') === '1' ? (
    <ProjectLab initialCursor={initialCursor} initialItems={initialItems} fallback={children} />
  ) : (
    children
  );
};
