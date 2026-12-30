'use client';

import React, { lazy, type ReactNode, Suspense } from 'react';
import { useSearchParams } from 'react-router';

import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { PageShell } from '@/widgets/page-shell/ui/page-shell';

const Office = lazy(async () => ({
  default: (await import('@/widgets/office')).Office,
}));

/** 사무실 주소에서만 장면을 불러오고, WebGL을 쓸 수 없으면 원문과 다운로드를 그대로 제공합니다. */
export const ResumeMode = ({ children }: { children: ReactNode }) => {
  const [query] = useSearchParams();
  const page = <PageShell>{children}</PageShell>;
  if (query?.get('office') !== '1') return page;
  return (
    <Suspense fallback={<SceneLoadingShell />}>
      <Office resume={children} fallback={page} />
    </Suspense>
  );
};
