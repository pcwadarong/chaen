'use client';

import React, { type ReactNode, useState } from 'react';
import { css, cva, cx } from 'styled-system/css';

import type {
  AdminArticleListItem,
  AdminGoogleArticleTraffic,
} from '@/entities/article/model/types';
import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';
import { buildDraftContinueHref } from '@/entities/editor/model/build-draft-continue-href';
import type {
  PdfFileAssetKey,
  PdfFileDownloadLog,
  PdfFileDownloadSource,
} from '@/entities/pdf-file/model/types';
import { Link as LocalizedLink } from '@/i18n/navigation';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { formatKoreanDateTime } from '@/shared/lib/date/format-korean-date-time';
import { adminRowLinkClass } from '@/shared/ui/admin-list/admin-list';
import { AppLink } from '@/shared/ui/app-link/app-link';
import { DraftIcon, FileIcon, LockIcon } from '@/shared/ui/icons/app-icons';
import { LinkPendingMark } from '@/shared/ui/link-pending/link-pending';
import { Segmented } from '@/shared/ui/segmented/segmented';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import type { ExpiringTicket } from '@/views/admin-analytics/model/summarize-dashboard';
import { SearchTrendChart } from '@/views/admin-analytics/ui/search-trend-chart';
import { AdminConsolePage } from '@/widgets/admin-console';
import { formatDeadline } from '@/widgets/admin-gallery/model/describe-ticket';

type AdminAnalyticsPageProps = {
  /** 불러오지 못하면 `null`입니다. */
  articleSummary: { publicCount: number; viewCount: number } | null;
  drafts: EditorDraftSummary[];
  expiringTickets: ExpiringTicket[];
  googleArticleTraffic: AdminGoogleArticleTraffic;
  /** 서버가 화면을 만든 시각입니다. */
  now: number;
  /** 최근 28일 동안의 PDF 다운로드 수입니다. */
  pdfDownloadCount: string | null;
  pdfLogs: PdfFileDownloadLog[];
  topArticles: AdminArticleListItem[];
};

type TrafficMetric = 'clicks' | 'impressions';

const PREVIEW_COUNT = 5;

const METRIC_LABELS: Record<TrafficMetric, string> = { clicks: '클릭', impressions: '노출' };

const PDF_ASSET_LABELS: Record<PdfFileAssetKey, string> = {
  'portfolio-en': '포트폴리오 영문',
  'portfolio-ko': '포트폴리오 국문',
  'resume-en': '이력서 영문',
  'resume-ko': '이력서 국문',
};

const PDF_SOURCE_LABELS: Record<PdfFileDownloadSource, string> = {
  'project-page': '프로젝트 화면',
  'resume-page': '이력 화면',
};

/**
 * 세 자리마다 쉼표를 찍습니다.
 */
const formatNumber = (value: number) => value.toLocaleString('ko-KR');

/**
 * 주소에 섞인 한글을 읽을 수 있게 풀고, 글마다 같은 앞부분은 뺍니다.
 */
const formatArticlePath = (path: string) => {
  const shortPath = path.replace(/^\/(\w{2})\/articles\//, '$1 / ');

  try {
    return decodeURI(shortPath);
  } catch {
    return shortPath;
  }
};

/**
 * 관리자 대시보드입니다. 검색 유입의 흐름을 가장 크게, 나머지는 작게 보여줍니다.
 */
export const AdminAnalyticsPage = ({
  articleSummary,
  drafts,
  expiringTickets,
  googleArticleTraffic,
  now,
  pdfDownloadCount,
  pdfLogs,
  topArticles,
}: AdminAnalyticsPageProps) => {
  const [metric, setMetric] = useState<TrafficMetric>('clicks');
  const [areAllLogsShown, setAreAllLogsShown] = useState(false);
  const { daily, items, status } = googleArticleTraffic;
  // 날짜별 조회만 실패해도 합계를 알 수 없으므로 0과 구분합니다.
  const total =
    status === 'configured' && daily ? daily.reduce((sum, day) => sum + day[metric], 0) : null;
  const chartDays = daily && daily.length > 1 ? daily : null;
  const maxViewCount = Math.max(1, ...topArticles.map(({ view_count }) => view_count ?? 0));
  const shownLogs = areAllLogsShown ? pdfLogs : pdfLogs.slice(0, PREVIEW_COUNT);
  const shownDrafts = drafts.slice(0, PREVIEW_COUNT);

  return (
    <AdminConsolePage
      action={
        chartDays ? (
          <Segmented
            label="그래프에 보일 값"
            onChange={setMetric}
            options={[
              { label: METRIC_LABELS.clicks, value: 'clicks' },
              { label: METRIC_LABELS.impressions, value: 'impressions' },
            ]}
            value={metric}
          />
        ) : null
      }
      title="Dashboard"
    >
      <dl className={statsClass}>
        <Stat
          isMain
          label={`구글 검색 ${METRIC_LABELS[metric]}, 28일`}
          value={total === null ? null : formatNumber(total)}
        />
        <Stat
          label="누적 조회수"
          value={articleSummary && formatNumber(articleSummary.viewCount)}
        />
        <Stat label="받은 PDF, 28일" value={pdfDownloadCount} />
        <Stat label="공개 글" value={articleSummary && formatNumber(articleSummary.publicCount)} />
      </dl>

      <section aria-label="구글 검색 유입">
        {chartDays ? (
          <SearchTrendChart days={chartDays} metric={metric} metricLabel={METRIC_LABELS[metric]} />
        ) : (
          <p className={heroEmptyClass}>
            {status === 'not_configured'
              ? 'Search Console을 연결하면 여기에 보여요'
              : daily
                ? '아직 그래프로 그릴 만큼 모이지 않았어요'
                : '검색 유입을 불러오지 못했어요'}
          </p>
        )}
      </section>

      <div className={panelsClass}>
        <Panel emptyText="아직 글이 없어요" isEmpty={topArticles.length === 0} title="많이 읽힌 글">
          <ol className={listClass}>
            {topArticles.map(article => {
              const viewCount = article.view_count ?? 0;

              return (
                <li className={rowClass} key={article.id}>
                  {article.slug ? (
                    <LocalizedLink
                      className={adminRowLinkClass}
                      href={`/articles/${resolvePublicContentPathSegment(article)}`}
                      prefetch={false}
                    >
                      {article.title}
                    </LocalizedLink>
                  ) : (
                    <span className={textClass}>{article.title}</span>
                  )}
                  <span className={valueClass}>{formatNumber(viewCount)}</span>
                  <span
                    aria-hidden
                    className={barClass}
                    style={{ width: `${(viewCount / maxViewCount) * 100}%` }}
                  />
                </li>
              );
            })}
          </ol>
        </Panel>

        <Panel
          emptyText="최근 28일 동안 없었어요"
          isEmpty={items.length === 0}
          title="검색으로 들어온 글"
        >
          <ul className={listClass}>
            {items.map(item => (
              <li key={item.url}>
                <DetailRow
                  details={[
                    ['노출', formatNumber(item.impressions)],
                    ['클릭률', `${(item.ctr * 100).toFixed(1)}%`],
                    ['평균 순위', item.position.toFixed(1)],
                  ]}
                  href={item.url}
                  title={formatArticlePath(item.path)}
                  value={formatNumber(item.clicks)}
                />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          emptyText="남은 일이 없어요"
          isEmpty={shownDrafts.length === 0 && expiringTickets.length === 0}
          title="이어서 할 일"
        >
          <ul className={listClass}>
            {expiringTickets.map(ticket => (
              <li className={rowClass} key={ticket.id}>
                <LockIcon aria-hidden className={rowIconClass} color="current" />
                <AppLink className={adminRowLinkClass} href="/admin/gallery?view=codes">
                  {ticket.label} 코드
                </AppLink>
                <span className={cx(valueClass, soonClass)}>
                  {formatDeadline(ticket, now)} 만료
                </span>
              </li>
            ))}
            {shownDrafts.map(draft => (
              <li className={rowClass} key={draft.id}>
                <DraftIcon aria-hidden className={rowIconClass} color="current" />
                <AppLink className={adminRowLinkClass} href={buildDraftContinueHref(draft)}>
                  {draft.title}
                  <LinkPendingMark href={buildDraftContinueHref(draft)} />
                </AppLink>
                <span className={valueClass}>
                  {formatKoreanDateTime(draft.updatedAt).slice(5, 10).replace('-', '.')}
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel emptyText="아직 없어요" isEmpty={pdfLogs.length === 0} title="PDF 다운로드">
          <ul className={listClass}>
            {shownLogs.map(log => (
              <li key={log.id}>
                <DetailRow
                  details={[
                    ['받은 곳', PDF_SOURCE_LABELS[log.source]],
                    ['유입', log.utm_source ?? '없음'],
                    ['이전 주소', log.referer_path ?? log.referer ?? '없음'],
                  ]}
                  icon={<FileIcon aria-hidden className={rowIconClass} color="current" />}
                  title={PDF_ASSET_LABELS[log.asset_key]}
                  value={formatKoreanDateTime(log.created_at).slice(5).replace('-', '.')}
                />
              </li>
            ))}
          </ul>
          {pdfLogs.length > PREVIEW_COUNT ? (
            <button
              aria-expanded={areAllLogsShown}
              className={moreClass}
              onClick={() => setAreAllLogsShown(previous => !previous)}
              type="button"
            >
              {areAllLogsShown ? '접기' : `${pdfLogs.length - PREVIEW_COUNT}건 더 보기`}
            </button>
          ) : null}
        </Panel>
      </div>
    </AdminConsolePage>
  );
};

type StatProps = { isMain?: boolean; label: string; value: string | null };

/**
 * 이름과 값으로 된 지표입니다. 값을 모르면 0으로 보이지 않게 줄로 표시합니다. 가장 중요한 하나만 크게 보여줍니다.
 */
const Stat = ({ isMain = false, label, value }: StatProps) => (
  <div className={statClass({ isMain })}>
    <dt className={statLabelClass}>{label}</dt>
    <dd className={statValueClass({ isMain })}>{value ?? '-'}</dd>
  </div>
);

type PanelProps = { children: ReactNode; emptyText: string; isEmpty: boolean; title: string };

/**
 * 제목이 붙은 목록 한 구역입니다.
 */
const Panel = ({ children, emptyText, isEmpty, title }: PanelProps) => {
  const titleId = React.useId();

  return (
    <section aria-labelledby={titleId} className={panelClass}>
      <h2 className={panelTitleClass} id={titleId}>
        {title}
      </h2>
      {isEmpty ? <p className={panelEmptyClass}>{emptyText}</p> : children}
    </section>
  );
};

type DetailRowProps = {
  details: readonly (readonly [string, string])[];
  /** 펼친 자리에 놓을 바로가기입니다. */
  href?: string;
  icon?: ReactNode;
  title: string;
  value: string;
};

/**
 * 누르면 자세한 값이 펼쳐지는 한 줄입니다.
 */
const DetailRow = ({ details, href, icon, title, value }: DetailRowProps) => (
  <details className={detailsClass}>
    <summary className={cx(rowClass, summaryClass)}>
      {icon}
      <span className={textClass}>{title}</span>
      <span className={valueClass}>{value}</span>
    </summary>
    <dl className={detailListClass}>
      {details.map(([label, detail]) => (
        <div className={detailClass} key={label}>
          <dt>{label}</dt>
          <dd>{detail}</dd>
        </div>
      ))}
      {href ? (
        <div>
          <dt className={srOnlyClass}>바로가기</dt>
          <dd className={detailLinkCellClass}>
            <a className={detailLinkClass} href={href} rel="noopener noreferrer" target="_blank">
              글 열기
              <span className={srOnlyClass}> (새 창에서 열림)</span>
            </a>
          </dd>
        </div>
      ) : null}
    </dl>
  </details>
);

const heroEmptyClass = css({
  display: 'grid',
  placeItems: 'center',
  minHeight: '40',
  m: '0',
  borderRadius: '2xl',
  background: 'surfaceMuted',
  color: 'muted',
  fontSize: 'sm',
});

const statsClass = css({
  display: 'grid',
  gridTemplateColumns: '[minmax(0, 2fr) repeat(3, minmax(0, 1fr))]',
  alignItems: 'end',
  gap: '6',
  m: '0',
  _mobileLargeDown: { gridTemplateColumns: '[repeat(3, minmax(0, 1fr))]', columnGap: '3' },
});

const statClass = cva({
  base: { display: 'flex', flexDirection: 'column-reverse', gap: '1.5', minWidth: '0' },
  variants: { isMain: { false: {}, true: { _mobileLargeDown: { gridColumn: '[1 / -1]' } } } },
});

const statLabelClass = css({ color: 'muted', fontSize: 'sm', whiteSpace: 'nowrap' });

const statValueClass = cva({
  base: {
    m: '0',
    fontWeight: 'semibold',
    lineHeight: 'none',
    letterSpacing: '[-0.03em]',
    fontVariantNumeric: 'tabular-nums',
  },
  variants: { isMain: { false: { fontSize: 'xl' }, true: { fontSize: '5xl' } } },
});

const panelsClass = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(2, minmax(0, 1fr))]',
  columnGap: '16',
  rowGap: '14',
  mt: '8',
  _desktopDown: { columnGap: '10' },
  _tabletDown: { gridTemplateColumns: '[minmax(0, 1fr)]', rowGap: '12', mt: '4' },
});

const panelClass = css({
  display: 'grid',
  gridTemplateColumns: '[minmax(0, 1fr)]',
  alignContent: 'start',
  gap: '2',
  minWidth: '0',
});

const panelTitleClass = css({ m: '0', fontSize: 'md', fontWeight: 'semibold' });

const panelEmptyClass = css({ m: '0', py: '3', color: 'muted', fontSize: 'sm' });

const listClass = css({ listStyle: 'none', m: '0', p: '0', fontSize: 'sm' });

const rowClass = css({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: '3',
  minHeight: '12',
  minWidth: '0',
  borderBottom: '[1px solid var(--colors-surface-muted)]',
});

const textClass = css({
  flex: '1',
  minWidth: '0',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const rowIconClass = css({ '& [stroke]': { color: 'muted', strokeWidth: '[1.75]' } });

const valueClass = css({
  flex: 'none',
  ml: 'auto',
  color: 'muted',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
});

const soonClass = css({ '&&': { color: { base: 'amber.700', _dark: 'amber.400' } } });

/** 줄 아래의 선이 곧 막대입니다. */
const barClass = css({
  position: 'absolute',
  left: '0',
  bottom: '[-1px]',
  height: '[2px]',
  background: { base: 'blue.500', _dark: 'blue.400' },
});

const detailsClass = css({ minWidth: '0' });

const summaryClass = css({
  listStyle: 'none',
  cursor: 'pointer',
  transition: '[color 150ms ease]',
  '&::-webkit-details-marker': { display: 'none' },
  '@media (hover: hover)': { _hover: { color: 'primary' } },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[-2px]' },
});

const detailListClass = css({
  display: 'grid',
  gap: '2',
  m: '0',
  py: '4',
  borderBottom: '[1px solid var(--colors-surface-muted)]',
});

const detailClass = css({
  display: 'flex',
  justifyContent: 'space-between',
  gap: '6',
  '& dt': { flex: 'none', color: 'muted' },
  '& dd': { m: '0', minWidth: '0', overflowWrap: 'anywhere', textAlign: 'right' },
});

const detailLinkCellClass = css({ m: '0' });

const detailLinkClass = css({
  color: { base: 'blue.600', _dark: 'primary' },
  textDecoration: 'none',
  _hover: { textDecoration: 'underline', textUnderlineOffset: '[0.18em]' },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const moreClass = css({
  justifySelf: 'start',
  minHeight: '10',
  color: 'muted',
  fontSize: 'sm',
  cursor: 'pointer',
  '@media (hover: hover)': { _hover: { color: 'text' } },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});
