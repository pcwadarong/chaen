'use client';

import { useSearchParams } from 'next/navigation';
import React, { lazy, type ReactNode, Suspense } from 'react';

import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';

const Office = lazy(async () => ({
  default: (await import('@/widgets/office')).Office,
}));

/** 사무실 주소에서만 장면을 불러오고, WebGL을 쓸 수 없으면 원문과 다운로드를 그대로 제공합니다. */
export const ResumeMode = ({ children, resume }: { children: ReactNode; resume: ReactNode }) => {
  const query = useSearchParams();
  if (query?.get('office') !== '1') return children;
  return (
    <Suspense fallback={<SceneLoadingShell />}>
      <Office resume={resume} fallback={children} />
    </Suspense>
  );
};
