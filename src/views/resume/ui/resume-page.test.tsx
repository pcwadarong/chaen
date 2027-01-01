import React from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { IntlProvider } from 'use-intl';

import { koMessages } from '@/i18n/testing/ko-messages';
import { createQueryClientWrapper } from '@/shared/lib/test/render-with-query-client';
import { RouterTestWrapper } from '@/shared/lib/test/render-with-router';
import { ResumePage } from '@/views/resume/ui/resume-page';

/**
 * resume 페이지 서버 렌더링 결과를 HTML 문자열로 수집합니다.
 */
const renderResumePageHtml = async () => {
  const QueryClientTestWrapper = createQueryClientWrapper();
  const stream = await renderToReadableStream(
    <IntlProvider locale="ko" messages={koMessages}>
      <RouterTestWrapper>
        <QueryClientTestWrapper>
          <ResumePage
            content={{
              body: ['## 핵심 경험', '', '- Next.js App Router', '- Markdown preview'].join('\n'),
              description: '설명',
              locale: 'ko',
              title: '박채원 이력서',
              updated_at: '2026-03-20T00:00:00.000Z',
            }}
            downloadLabels={{ portfolio: '포트폴리오 받기', resume: '이력서 받기' }}
          />
        </QueryClientTestWrapper>
      </RouterTestWrapper>
    </IntlProvider>,
  );

  return new Response(stream).text();
};

describe('ResumePage', () => {
  it('본문을 markdown 렌더링 결과로 노출한다', async () => {
    const html = await renderResumePageHtml();
    const document = new DOMParser().parseFromString(html, 'text/html');

    expect(document.querySelector('h2')?.textContent).toContain('핵심 경험');
    expect(document.querySelector('ul li')?.textContent).toBe('Next.js App Router');
    expect(document.querySelector('div[lang="ko"]')).toBeTruthy();
  });

  it('모두에게 캐시하는 HTML에는, 문서별 받기 버튼과 파일 주소가 없어야 한다', async () => {
    const html = (await renderResumePageHtml()).replace(/<script[\s\S]*?<\/script>/g, '');

    expect(html).not.toMatch(/이력서 받기|포트폴리오 받기|\/api\/pdf/);
  });
});
