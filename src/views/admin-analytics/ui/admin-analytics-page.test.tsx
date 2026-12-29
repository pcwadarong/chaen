/* @vitest-environment jsdom */

import { fireEvent, render, screen, within } from '@testing-library/react';
import React, { type AnchorHTMLAttributes, type ReactNode } from 'react';

import type { AdminArticleListItem } from '@/entities/article/model/types';
import type { PdfFileDownloadLog } from '@/entities/pdf-file/model/types';
import { RouterTestWrapper } from '@/shared/lib/test/render-with-router';
import { AdminAnalyticsPage } from '@/views/admin-analytics/ui/admin-analytics-page';

import '@testing-library/jest-dom/vitest';

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    children,
    href,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { children: ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/widgets/admin-console', () => ({
  AdminConsolePage: ({
    action,
    children,
  }: {
    action?: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      {action}
      {children}
    </div>
  ),
}));

describe('AdminAnalyticsPage', () => {
  const googleArticleTraffic = {
    daily: [
      { clicks: 5, date: '2026-03-28', impressions: 20 },
      { clicks: 13, date: '2026-03-29', impressions: 30 },
    ],
    items: [
      {
        clicks: 18,
        ctr: 0.36,
        impressions: 50,
        path: '/ko/articles/google-search-console',
        position: 2.8,
        url: 'https://chaen.dev/ko/articles/google-search-console',
      },
    ],
    status: 'configured' as const,
  };

  const pdfLogs: PdfFileDownloadLog[] = [
    {
      id: 'log-1',
      asset_key: 'resume-ko',
      kind: 'resume' as const,
      file_locale: 'ko' as const,
      source: 'resume-page',
      utm_source: 'linkedin',
      referer: 'https://chaen.dev',
      referer_path: '/ko/resume',
      device_type: 'desktop' as const,
      country_code: 'KR',
      ip: null,
      created_at: '2026-03-30T10:00:00.000Z',
    },
  ];

  const topArticles: AdminArticleListItem[] = [
    {
      id: 'article-1',
      title: '글 1',
      slug: 'article-1',
      visibility: 'public' as const,
      publish_at: '2026-03-20T09:00:00.000Z',
      thumbnail_url: null,
      created_at: '2026-03-18T09:00:00.000Z',
      updated_at: '2026-03-21T09:00:00.000Z',
      view_count: 42,
    },
  ];

  const baseProps = {
    articleSummary: { publicCount: 3, viewCount: 1234 },
    drafts: [],
    expiringTickets: [],
    googleArticleTraffic,
    now: Date.parse('2026-03-30T12:00:00.000Z'),
    pdfDownloadCount: '7',
    pdfLogs,
    topArticles,
  };

  it('Google 유입이 연결된 상태일 때, 대시보드는 합계와 요약 지표, 글 목록을 함께 렌더링해야 한다', () => {
    render(<AdminAnalyticsPage {...baseProps} />, { wrapper: RouterTestWrapper });

    expect(screen.getAllByText('18')).toHaveLength(2);
    expect(screen.getByText('1,234')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '글 1' })).toHaveAttribute(
      'href',
      '/articles/article-1',
    );
    expect(screen.getByText('ko / google-search-console')).toBeInTheDocument();
    expect(screen.getByText('이력서 국문')).toBeInTheDocument();
  });

  it('그래프의 값을 노출로 바꾸면, 대시보드는 노출 합계와 날짜별 노출을 보여줘야 한다', () => {
    render(<AdminAnalyticsPage {...baseProps} />, { wrapper: RouterTestWrapper });

    fireEvent.click(screen.getByRole('button', { name: '노출' }));

    expect(screen.getByText('구글 검색 노출, 28일')).toBeInTheDocument();
    const table = screen.getByRole('table', { name: '날짜별 노출' });
    expect(within(table).getByRole('row', { name: '3월 29일 30' })).toBeInTheDocument();
  });

  it('그래프에서 왼쪽 방향키를 누르면, 그래프는 하루 전의 값을 알려야 한다', () => {
    render(<AdminAnalyticsPage {...baseProps} />, { wrapper: RouterTestWrapper });

    const chart = screen.getByRole('slider', { name: /날짜별 클릭/ });
    expect(chart).toHaveAttribute('aria-valuetext', '3월 29일 13');

    fireEvent.keyDown(chart, { key: 'ArrowLeft' });

    expect(chart).toHaveAttribute('aria-valuetext', '3월 28일 5');
  });

  it('Search Console이 연결되지 않았을 때, 대시보드는 그래프 대신 연결 안내를 보여줘야 한다', () => {
    render(
      <AdminAnalyticsPage
        {...baseProps}
        googleArticleTraffic={{ daily: [], items: [], status: 'not_configured' }}
      />,
      { wrapper: RouterTestWrapper },
    );

    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.getByText('Search Console을 연결하면 여기에 보여요')).toBeInTheDocument();
  });

  it('쓰다 만 글과 곧 만료되는 코드가 있을 때, 이어서 할 일은 각각의 처리 화면으로 연결되어야 한다', () => {
    render(
      <AdminAnalyticsPage
        {...baseProps}
        drafts={[
          {
            contentId: null,
            contentType: 'article',
            id: 'draft-1',
            title: '쓰던 글',
            updatedAt: '2026-03-30T10:00:00.000Z',
          },
        ]}
        expiringTickets={[
          { expiresOn: '2026-04-01', expiresTime: null, id: 'ticket-1', label: '편집자' },
        ]}
      />,
      { wrapper: RouterTestWrapper },
    );

    expect(screen.getByRole('link', { name: '쓰던 글' })).toHaveAttribute(
      'href',
      '/admin/articles/new?draftId=draft-1',
    );
    expect(screen.getByRole('link', { name: '편집자 코드' })).toHaveAttribute(
      'href',
      '/admin/gallery?view=codes',
    );
  });

  it('다운로드 기록이 다섯 건보다 많을 때, 더 보기를 누르기 전에는 다섯 건만 보여줘야 한다', () => {
    const logs = Array.from({ length: 7 }, (_, index) => ({ ...pdfLogs[0], id: `log-${index}` }));
    render(<AdminAnalyticsPage {...baseProps} pdfLogs={logs} />, { wrapper: RouterTestWrapper });

    expect(screen.getAllByText('이력서 국문')).toHaveLength(5);

    fireEvent.click(screen.getByRole('button', { name: '2건 더 보기' }));

    expect(screen.getAllByText('이력서 국문')).toHaveLength(7);
  });

  it('날짜별 유입만 불러오지 못했을 때, 대시보드는 합계를 모른다고 보여주고 글 목록은 유지해야 한다', () => {
    render(
      <AdminAnalyticsPage
        {...baseProps}
        googleArticleTraffic={{ ...googleArticleTraffic, daily: null }}
      />,
      { wrapper: RouterTestWrapper },
    );

    expect(screen.getByText('-')).toBeInTheDocument();
    expect(screen.getByText('검색 유입을 불러오지 못했어요')).toBeInTheDocument();
    expect(screen.getByText('ko / google-search-console')).toBeInTheDocument();
  });

  it('유입이 하나도 없을 때, 대시보드는 불러오지 못한 것과 구분되게 0을 보여줘야 한다', () => {
    render(
      <AdminAnalyticsPage
        {...baseProps}
        googleArticleTraffic={{ ...googleArticleTraffic, daily: [], items: [] }}
      />,
      { wrapper: RouterTestWrapper },
    );

    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('아직 그래프로 그릴 만큼 모이지 않았어요')).toBeInTheDocument();
  });

  it('합계를 불러오지 못했을 때, 대시보드는 0 대신 값을 모른다고 보여줘야 한다', () => {
    render(<AdminAnalyticsPage {...baseProps} articleSummary={null} pdfDownloadCount={null} />, {
      wrapper: RouterTestWrapper,
    });

    expect(screen.queryByText('0')).toBeNull();
    expect(screen.getAllByText('-')).toHaveLength(3);
  });

  it('slug가 없는 인기 아티클이 있을 때, 대시보드는 링크 대신 텍스트를 렌더링해야 한다', () => {
    render(
      <AdminAnalyticsPage {...baseProps} topArticles={[{ ...topArticles[0], slug: null }]} />,
      { wrapper: RouterTestWrapper },
    );

    expect(screen.getByText('글 1')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '글 1' })).not.toBeInTheDocument();
  });
});
