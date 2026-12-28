// @vitest-environment node
import Image from 'next/image';
import React, { Suspense } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { ProjectMode } from '@/views/project/ui/project-mode';

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('lab=1') }));
vi.mock('@/widgets/project-lab', () => ({
  ProjectLab: React.lazy(() => new Promise<never>(() => {})),
}));

it('연구실을 불러오는 동안 서버 응답에 목록의 썸네일이 포함되지 않아야 한다', () => {
  const list = (
    <Image
      unoptimized
      width={480}
      height={270}
      src="/large-preview.gif"
      alt="프로젝트 대표 이미지"
    />
  );
  const html = renderToString(
    <Suspense fallback={list}>
      <ProjectMode initialCursor={null} initialItems={[]}>
        {list}
      </ProjectMode>
    </Suspense>,
  );
  expect(html).not.toContain('/large-preview.gif');
});
