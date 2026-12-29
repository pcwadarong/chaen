// @vitest-environment node
import React, { Suspense } from 'react';
import { renderToReadableStream, renderToString } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';

import { ResumeMode } from '@/views/resume/ui/resume-mode';

const query = vi.hoisted(() => new URLSearchParams());
beforeEach(() => {
  query.delete('noWebgl');
  query.delete('pending');
});
vi.mock('next/navigation', () => ({ useSearchParams: () => query }));
vi.mock('@/widgets/office', () => ({
  Office: ({ resume, fallback }: { resume: React.ReactNode; fallback: React.ReactNode }) => {
    if (query.has('pending')) throw new Promise<never>(() => {});
    return <>{query.has('noWebgl') ? fallback : resume}</>;
  },
}));

const page = (
  <ResumeMode resume={<article>공개 경력</article>}>
    <main>
      공개 경력<button>다운로드</button>
    </main>
  </ResumeMode>
);

it('사무실을 지정하지 않은 이력서 주소는 본문과 다운로드 버튼을 즉시 보여 줘야 한다', () => {
  query.set('office', '0');
  const html = renderToString(page);
  expect(html).toContain('공개 경력');
  expect(html).toContain('다운로드');
});

it('사무실을 불러오는 동안은 이력서 본문과 다운로드 UI가 먼저 그려지지 않아야 한다', () => {
  query.set('office', '1');
  query.set('pending', '1');
  const html = renderToString(<Suspense fallback="바깥 대기 화면">{page}</Suspense>);
  expect(html).not.toContain('공개 경력');
  expect(html).not.toContain('다운로드');
  expect(html).not.toContain('바깥 대기 화면');
});

it('사무실에서는 프린터에 다운로드를 맡기고 WebGL 미지원 환경에서는 원래 이력서로 이어져야 한다', async () => {
  query.set('office', '1');
  const office = await new Response(await renderToReadableStream(page)).text();
  expect(office).toContain('공개 경력');
  expect(office).not.toContain('다운로드');
  query.set('noWebgl', '1');
  const fallback = await new Response(await renderToReadableStream(page)).text();
  expect(fallback).toContain('공개 경력');
  expect(fallback).toContain('다운로드');
});
