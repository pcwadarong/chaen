/* @vitest-environment jsdom */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'use-intl';

import { DocumentDialog } from '@/features/document-access/ui/document-dialog';
import { DocumentDownloads } from '@/features/document-access/ui/document-downloads';
import { enterGallery } from '@/features/gallery-ticket/api/enter-gallery';
import { koMessages } from '@/i18n/testing/ko-messages';
import { createActionSuccess } from '@/shared/lib/action/action-result';

import '@testing-library/jest-dom/vitest';

vi.mock('@/features/gallery-ticket/api/enter-gallery', () => ({ enterGallery: vi.fn() }));

const RESUME = {
  files: [{ fileName: 'resume.pdf', href: '/api/pdf/resume', locale: null }],
  kind: 'resume',
};

describe('DocumentDialog', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('서랍에서 코드를 열면, 먼저 열어 봤던 이력서에도 받기 버튼이 나와야 한다', async () => {
    let documents: object[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(documents)),
    );
    vi.mocked(enterGallery).mockImplementation(async () => {
      documents = [RESUME];

      return createActionSuccess('/ko/resume');
    });
    const client = new QueryClient();
    const show = (screenContent: React.ReactNode) =>
      render(
        <IntlProvider locale="ko" messages={koMessages}>
          <QueryClientProvider client={client}>{screenContent}</QueryClientProvider>
        </IntlProvider>,
      );
    const resume = (
      <DocumentDownloads
        labels={{ portfolio: '포트폴리오 받기', resume: '이력서 받기' }}
        source="resume-page"
      />
    );

    const firstVisit = show(resume);
    await screen.findByRole('button', { name: 'PDF 받기' });
    firstVisit.unmount();

    const drawer = show(<DocumentDialog onClose={() => {}} source={null} />);
    fireEvent.change(await screen.findByLabelText('받으신 코드를 넣어주세요'), {
      target: { value: 'ABCDE-FGHJK' },
    });
    fireEvent.click(screen.getByRole('button', { name: '확인' }));
    await screen.findByRole('link', { name: /이력서/ });
    drawer.unmount();

    show(resume);
    expect(await screen.findByRole('link', { name: '이력서 받기' })).toBeInTheDocument();
  });
});
