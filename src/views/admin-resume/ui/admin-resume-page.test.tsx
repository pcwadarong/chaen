/* @vitest-environment jsdom */

import { render, screen } from '@testing-library/react';
import React, { type ComponentProps, type ReactNode } from 'react';

import { RouterTestWrapper } from '@/shared/lib/test/render-with-router';
import { AdminResumePage } from '@/views/admin-resume/ui/admin-resume-page';

import '@testing-library/jest-dom/vitest';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/widgets/admin-console', () => ({
  AdminConsolePage: ({
    action,
    children,
    title,
  }: {
    action?: ReactNode;
    children: ReactNode;
    title: ReactNode;
  }) => (
    <section>
      <h1>{title}</h1>
      <div>{action}</div>
      <div>{children}</div>
    </section>
  ),
}));

vi.mock('@/widgets/admin-pdf-upload', () => ({
  AdminPdfUploadPanel: () => <div>pdf-panel</div>,
}));

const NO_DRAFTS: ComponentProps<typeof AdminResumePage>['drafts'] = [];

describe('AdminResumePage', () => {
  it('항상, AdminResumePage는 이력서 편집 CTA 하나와 PDF 관리 패널만 보여줘야 한다', () => {
    render(<AdminResumePage drafts={NO_DRAFTS} pdfUploadItems={[]} />, {
      wrapper: RouterTestWrapper,
    });

    expect(screen.getByRole('link', { name: '이력서 편집' })).toHaveAttribute(
      'href',
      '/admin/resume/edit',
    );
    expect(screen.getByText('pdf-panel')).toBeTruthy();
    expect(screen.queryByText('쓰다 만 이력서')).toBeNull();
  });

  it('쓰다 만 이력서가 있으면, 이어 쓰는 화면으로 연결되어야 한다', () => {
    const drafts = [
      {
        contentId: null,
        contentType: 'resume' as const,
        id: 'resume-draft-1',
        title: '이력서 초안',
        updatedAt: '2026-03-13T09:00:00.000Z',
      },
    ];
    render(<AdminResumePage drafts={drafts} pdfUploadItems={[]} />, { wrapper: RouterTestWrapper });

    expect(screen.getByRole('link', { name: '이력서 초안' })).toHaveAttribute(
      'href',
      '/admin/resume/edit?draftId=resume-draft-1',
    );
  });
});
