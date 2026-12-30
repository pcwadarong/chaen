'use client';

import React, { lazy, type MouseEvent, type ReactNode, Suspense, useMemo } from 'react';
import { css } from 'styled-system/css';
import { useLocale, useTranslations } from 'use-intl';

import type { useSceneReader } from '@/entities/scene/lib/use-scene-reader';
import {
  formatReaderTarget,
  type ReaderTarget,
  readerTargetFromLink,
} from '@/entities/scene/model/reader-target';
import { SceneReader } from '@/entities/scene/ui/scene-reader';
import {
  ReaderDocumentMissingError,
  useReaderDocument,
} from '@/features/read-in-scene/model/use-reader-document';
import type { AppLocale } from '@/i18n/routing';
import { isPlainClick } from '@/shared/lib/dom/is-plain-click';
import { Button } from '@/shared/ui/button/button';
import { BodyHtmlContext } from '@/shared/ui/markdown/body-html';
import { MarkdownRenderer } from '@/shared/ui/markdown/markdown-renderer';
import { PageShell } from '@/widgets/page-shell/ui/page-shell';

// 읽을 때만 해당 상세 화면을 불러옵니다. 사무실과 연구실 입장 시 댓글·공유 코드를 받지 않습니다.
const ArticleDetail = lazy(async () => ({
  default: (await import('@/widgets/detail-page/ui/article-detail')).ArticleDetail,
}));
const ProjectDetail = lazy(async () => ({
  default: (await import('@/widgets/detail-page/ui/project-detail')).ProjectDetail,
}));

type SceneReadingProps = {
  reader: ReturnType<typeof useSceneReader>;
  /** 사무실에서만 넘기는 이력서입니다. */
  resume?: ReactNode;
};

/** 3D의 어느 방에서든 이력서, 프로젝트, 글을 같은 창에서 읽습니다. 방을 떠나지 않습니다. */
export const SceneReading = ({ reader, resume }: SceneReadingProps) => {
  const t = useTranslations('Scene');
  const { back, close, open, target } = reader;
  if (!target) return null;
  const key = formatReaderTarget(target);

  /** 이 사이트의 글은 같은 창에서, 나머지는 새 탭에서 열어 3D를 떠나지 않게 합니다. */
  const follow = (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    // 링크를 건 사진도 글 화면처럼 이동 대신 확대합니다. 사진이 직접 처리합니다.
    if (event.target.closest('img[data-markdown-viewer-id]')) return;
    const link = event.target.closest('a');
    if (!link?.href || link.hasAttribute('download') || !isPlainClick(event)) return;
    const anchor = link.getAttribute('href');
    if (anchor?.startsWith('#')) {
      // 주소에 남기면 같은 글이 방문 기록에 또 쌓여, 창을 닫을 때 걸립니다.
      event.preventDefault();
      document.getElementById(decodeURIComponent(anchor.slice(1)))?.scrollIntoView();
      return;
    }
    const next = readerTargetFromLink(link.href, window.location.origin);
    if (next) {
      event.preventDefault();
      event.stopPropagation();
      open(next);
    } else {
      // AppLink의 라우터가 현재 탭을 바꾸지 않도록 전파만 막고 새 탭 열기는 브라우저에 맡깁니다.
      event.stopPropagation();
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  };

  return (
    <SceneReader
      contentKey={key}
      onBack={back}
      onClose={close}
      onContentClickCapture={follow}
      title={t(`readerNames.${target.kind}`)}
    >
      {target.kind === 'resume' ? (
        <PageShell as="article">{resume}</PageShell>
      ) : (
        <Document key={key} target={target} />
      )}
    </SceneReader>
  );
};

/** 원문과 같은 상세 컴포넌트에 본문을 넘깁니다. 창 안에는 왼쪽 아카이브를 그리지 않습니다. */
const Document = ({ target }: { target: Exclude<ReaderTarget, { kind: 'resume' }> }) => {
  const t = useTranslations('Scene');
  const locale = useLocale() as AppLocale;
  const { data, error, isFetching, refetch } = useReaderDocument(target);
  // 페이지는 하단 자료를 스트리밍하고, 읽기 API는 같은 자료를 본문과 함께 반환합니다.
  const detail = useMemo(() => {
    if (!data) return null;
    return data.kind === 'articles' ? (
      <ArticleDetail
        item={data.item}
        locale={locale}
        tagLabels={data.tagLabels}
        relatedArticles={Promise.resolve(data.relatedArticles)}
      >
        <MarkdownRenderer locale={locale} markdown={null} />
      </ArticleDetail>
    ) : (
      <ProjectDetail
        item={data.item}
        locale={locale}
        initialArchivePagePromise={Promise.resolve(data.archivePage)}
      />
    );
  }, [data, locale]);
  const loading = (
    <p className={noticeClass} role="status">
      {t('readerLoading')}
    </p>
  );
  if (!data) {
    const isMissing = error instanceof ReaderDocumentMissingError;

    return isFetching ? (
      loading
    ) : (
      <div className={noticeClass} role="alert">
        <p>{t(isMissing ? 'readerMissing' : 'readerError')}</p>
        {!isMissing && (
          <Button onClick={() => void refetch()} size="sm" type="button">
            {t('readerRetry')}
          </Button>
        )}
      </div>
    );
  }

  return (
    <Suspense fallback={loading}>
      <BodyHtmlContext value={{ html: data.html, id: data.item.id }}>{detail}</BodyHtmlContext>
    </Suspense>
  );
};

const noticeClass = css({
  display: 'grid',
  justifyItems: 'center',
  gap: '4',
  py: '20',
  color: 'muted',
  textAlign: 'center',
});
