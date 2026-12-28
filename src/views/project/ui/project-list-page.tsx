import { useTranslations } from 'next-intl';
import React, { Suspense } from 'react';
import { css } from 'styled-system/css';

import type { ProjectListItem } from '@/entities/project/model/types';
import { Link } from '@/i18n/navigation';
import { DeferredPdfDownloadPopover } from '@/shared/ui/pdf-download-popover/deferred-pdf-download-popover';
import { ProjectMode } from '@/views/project/ui/project-mode';
import { PageHeader, PageSection, PageShell } from '@/widgets/page-shell/ui/page-shell';
import { ProjectFeed } from '@/widgets/project-feed/ui/project-feed';

export type ProjectListPageProps = {
  prerenderList?: boolean;
  initialCursor: string | null;
  initialItems: ProjectListItem[];
  locale: string;
  portfolioButtonLabel: string;
  portfolioButtonUnavailableLabel: string;
};

/** 프로젝트 목록 페이지 컨테이너입니다. */
export const ProjectListPage = ({
  prerenderList,
  initialCursor,
  initialItems,
  locale,
  portfolioButtonLabel,
  portfolioButtonUnavailableLabel,
}: ProjectListPageProps) => {
  const t = useTranslations('Project');

  const lab = useTranslations('Lab');
  const list = (
    <PageShell>
      <PageHeader
        action={
          <>
            <Link
              href="/project?lab=1"
              prefetch={false}
              className={css({
                textDecoration: 'underline',
                textUnderlineOffset: '[.2em]',
                mr: '3',
                whiteSpace: 'nowrap',
              })}
            >
              {lab('visit')}
            </Link>
            <DeferredPdfDownloadPopover
              kind="portfolio"
              label={portfolioButtonLabel}
              source="project-page"
              unavailableLabel={portfolioButtonUnavailableLabel}
            />
          </>
        }
        description={t('showcaseDescription')}
        title={t('showcaseTitle')}
      />
      <PageSection>
        <ProjectFeed
          emptyText={t('emptyProjects')}
          initialCursor={initialCursor}
          initialItems={initialItems}
          loadErrorText={t('loadError')}
          loadMoreEndText={t('loadMoreEnd')}
          loadingText={t('loading')}
          locale={locale}
          retryText={t('retry')}
        />
      </PageSection>
    </PageShell>
  );
  const mode = (
    <ProjectMode initialCursor={initialCursor} initialItems={initialItems}>
      {list}
    </ProjectMode>
  );
  // 정적 생성 때만 검색 조건을 모릅니다. 서버가 주소를 아는 경우 목록까지 전송하면
  // 연구실에 바로 들어가도 브라우저가 프로젝트 카드의 큰 GIF를 내려받습니다.
  return prerenderList ? <Suspense fallback={list}>{mode}</Suspense> : mode;
};
