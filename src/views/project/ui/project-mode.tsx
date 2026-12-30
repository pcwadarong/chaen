'use client';
import React, { type ReactNode, Suspense } from 'react';
import { useSearchParams } from 'react-router';

import type { ProjectListItem } from '@/entities/project/model/types';
import { findReadingHref } from '@/entities/scene/model/site-menu';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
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
  const [query] = useSearchParams();
  return query.get('lab') === '1' ? (
    // 연구실이 준비되는 동안 바깥 목록을 먼저 보내면 카드의 큰 GIF까지 내려받습니다.
    <Suspense fallback={<SceneLoadingShell />}>
      <ProjectLab
        initialCursor={initialCursor}
        initialItems={initialItems}
        fallback={children}
        readingHref={findReadingHref(query.get('from'), '/project')}
      />
    </Suspense>
  ) : (
    children
  );
};
