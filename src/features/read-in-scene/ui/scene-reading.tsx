'use client';

import { useLocale, useTranslations } from 'next-intl';
import React, { type MouseEvent, type ReactNode, useEffect } from 'react';
import { css } from 'styled-system/css';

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
import { isPlainClick } from '@/shared/lib/dom/is-plain-click';
import { Button } from '@/shared/ui/button/button';
import { BodyHtmlContext } from '@/shared/ui/markdown/body-html';
import { MarkdownRenderer } from '@/shared/ui/markdown/markdown-renderer';

type SceneReadingProps = {
  /** 글이 화면에 나오면 그 글의 id로 부릅니다. 같은 값을 주는 함수여야 합니다. */
  onArticleShown?: (articleId: string) => void;
  reader: ReturnType<typeof useSceneReader>;
  /** 사무실에서만 넘기는 이력서입니다. */
  resume?: ReactNode;
  /** 이력서 끝에 놓는 것입니다. 본문 밖이라 링크를 누르면 그대로 이동합니다. */
  resumeEnd?: ReactNode;
};

/** 3D의 어느 방에서든 이력서, 프로젝트, 글을 같은 창에서 읽습니다. 방을 떠나지 않습니다. */
export const SceneReading = ({ onArticleShown, reader, resume, resumeEnd }: SceneReadingProps) => {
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
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  };

  return (
    <SceneReader
      contentKey={key}
      onBack={back}
      onClose={close}
      title={t(`readerNames.${target.kind}`)}
    >
      <article className={pageClass}>
        <div onClickCapture={follow}>
          {target.kind === 'resume' ? (
            resume
          ) : (
            <Document key={key} onArticleShown={onArticleShown} target={target} />
          )}
        </div>
        {target.kind === 'resume' && resumeEnd}
      </article>
    </SceneReader>
  );
};

/** 제목과 날짜, 본문만 보여 줍니다. 댓글과 관련 글은 글 화면에만 있습니다. */
const Document = ({
  onArticleShown,
  target,
}: Pick<SceneReadingProps, 'onArticleShown'> & {
  target: Exclude<ReaderTarget, { kind: 'resume' }>;
}) => {
  const t = useTranslations('Scene');
  const locale = useLocale();
  const { data, error, isFetching, refetch } = useReaderDocument(target);
  const articleId = target.kind === 'articles' ? data?.id : undefined;
  useEffect(() => {
    if (articleId) onArticleShown?.(articleId);
  }, [articleId, onArticleShown]);

  if (!data) {
    const isMissing = error instanceof ReaderDocumentMissingError;

    return isFetching ? (
      <p className={noticeClass} role="status">
        {t('readerLoading')}
      </p>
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
    <>
      <header className={headingClass}>
        <h1 className={titleClass}>{data.title}</h1>
        {data.date && <p className={dateClass}>{data.date}</p>}
      </header>
      <BodyHtmlContext value={{ html: data.html, id: data.id }}>
        <MarkdownRenderer locale={locale} markdown={null} />
      </BodyHtmlContext>
    </>
  );
};

const pageClass = css({
  mx: 'auto',
  maxWidth: 'contentCompact',
  pl: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  pr: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  pt: '8',
  pb: '[max(var(--spacing-16), env(safe-area-inset-bottom))]',
});

const headingClass = css({ display: 'grid', gap: '3', pb: '8' });

const titleClass = css({
  fontSize: { base: '2xl', md: '4xl' },
  fontWeight: 'bold',
  lineHeight: 'tight',
  letterSpacing: '[-0.02em]',
  textWrap: 'balance',
  wordBreak: 'keep-all',
  '&:lang(ja)': { wordBreak: 'normal' },
});

const dateClass = css({ color: 'muted', fontSize: 'sm' });

const noticeClass = css({
  display: 'grid',
  justifyItems: 'center',
  gap: '4',
  py: '20',
  color: 'muted',
  textAlign: 'center',
});
