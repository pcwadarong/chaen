'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import { isNotebookThumbnail } from '@/entities/article/lib/notebook-thumbnail';
import type { ArticleListItem, ArticleListPage } from '@/entities/article/model/types';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { dedupeById } from '@/shared/lib/array/dedupe-by-id';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { formatYearMonthDay } from '@/shared/lib/date/format-year-month-day';
import { isPlainClick } from '@/shared/lib/dom/is-plain-click';
import { articles } from '@/shared/lib/query/query-keys';
import { normalizeImageUrl } from '@/shared/lib/url/normalize-image-url';
import { createImageViewerUrl } from '@/shared/ui/image-viewer/model/create-image-viewer-url';
import {
  NOTEBOOK,
  type NotebookEntry,
  type NotebookPage,
  turnDirection,
} from '@/widgets/project-lab/model/notebook-page';
import { createPageSound } from '@/widgets/project-lab/model/notebook-sound';
import { LabViewer } from '@/widgets/project-lab/ui/lab-viewer';

/** 세로가 긴 화면에서는 책 왼쪽 한 쪽만 확대합니다. 카메라와 같은 비율로 링크를 맞춥니다. */
const pageLayout = (columns: number) => {
  const unit = `min(${(200 * NOTEBOOK.widthRatio) / (NOTEBOOK.coverWidth * columns)}vw, ${(100 * NOTEBOOK.heightRatio) / NOTEBOOK.coverHeight}dvh)`;
  return {
    width: `calc(${unit} * ${columns * NOTEBOOK.pageWidth})`,
    height: `calc(${unit} * ${NOTEBOOK.pageHeight})`,
    top: `${100 * (0.5 - NOTEBOOK.liftRatio)}%`,
    gridTemplateColumns: `repeat(${columns}, 1fr)`,
  };
};
const portrait = `(max-aspect-ratio: ${NOTEBOOK.singleAspect})`;
const singleSize = pageLayout(1),
  spreadSize = pageLayout(2);
const linkTop = { top: `${100 * NOTEBOOK.linkRatio}%` };

/** 실제 링크와 그림에 같은 글 주소와 제목을 사용합니다. */
const entry = (item: ArticleListItem, label: string): NotebookEntry => {
  const path = item.thumbnail_url?.trim();
  const thumbnail = path?.startsWith('/') ? path : normalizeImageUrl(path);
  const href = item.slug?.trim() ? `/articles/${resolvePublicContentPathSegment(item)}` : null;
  return {
    title: item.title,
    summary: item.description ?? '',
    date: formatYearMonthDay(item.publish_at),
    thumbnail:
      thumbnail && isNotebookThumbnail(thumbnail)
        ? `/api/articles/${encodeURIComponent(item.id)}/thumbnail`
        : thumbnail
          ? createImageViewerUrl(thumbnail)
          : null,
    linkLabel: href ? label : null,
    href,
  };
};

/** 그림에 인쇄한 링크를 키보드, 스크린 리더와 터치로 열 수 있도록 겹칩니다. */
const Paper = ({ content, onRead }: { content: NotebookEntry; onRead: (slug: string) => void }) => (
  <article className={paper}>
    <div className={css({ srOnly: true })}>
      <h2>{content.title}</h2>
      {content.date && <time dateTime={content.date}>{content.date}</time>}
      {content.summary && <p>{content.summary}</p>}
    </div>
    {content.href && (
      <Link
        href={content.href}
        draggable={false}
        prefetch={false}
        className={read}
        style={linkTop}
        aria-haspopup="dialog"
        aria-label={`${content.title} · ${content.linkLabel}`}
        onClick={event => {
          if (!content.href || !isPlainClick(event)) return;
          event.preventDefault();
          onRead(content.href.slice('/articles/'.length));
        }}
      />
    )}
  </article>
);

/** API가 겹치는 글을 돌려주어도 한 글은 한 번만 보여 줍니다. */
const flatten = (pages: ArticleListPage[]) => dedupeById(pages.flatMap(page => page.items));

/** 좌우 한 쪽에 한 글씩 보여 주고, 현재 펼침면에 필요한 묶음까지만 가져옵니다. */
export const LabNotebook = ({
  onClose,
  onPage,
  onRead,
  sample,
}: {
  sample?: ArticleListPage;
  onClose: () => void;
  onPage?: (page: NotebookPage | null) => void;
  /** 글을 노트 위의 창에서 엽니다. 노트는 펼친 채로 남아, 닫으면 보던 쪽이 그대로 있습니다. */
  onRead: (slug: string) => void;
}) => {
  const t = useTranslations('Lab');
  const locale = useLocale() as AppLocale;
  const [sound] = useState(createPageSound);
  useEffect(() => sound.close, [sound]);
  const panel = useRef<HTMLElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const swiped = useRef(false);
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null);
  // 글 번호를 기억해 화면을 돌려도 읽던 글이 펼침면 안에 남습니다.
  const [index, setIndex] = useState(0);
  const [query] = useState(() => window.matchMedia?.(portrait));
  const [single, setSingle] = useState(!!query?.matches);
  useEffect(() => {
    if (!query) return;
    /** 오른쪽 링크가 사라지기 전에 남는 링크로 초점을 옮기고, 읽던 글을 한 쪽에 표시합니다. */
    const resize = () => {
      if (query.matches && book.current?.contains(document.activeElement)) {
        const [left, right] = book.current.querySelectorAll('article');
        const onRight = right?.contains(document.activeElement);
        setIndex(i => i - (i % 2) + (onRight ? 1 : 0));
        if (onRight) (left?.querySelector('a') ?? panel.current)?.focus();
      }
      setSingle(query.matches);
    };
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
  }, [query]);
  const columns = single ? 1 : 2;
  const { data, isFetching, isError, isFetchNextPageError, refetch, fetchNextPage, hasNextPage } =
    useInfiniteQuery({
      queryKey: articles.notebook(locale, !!sample),
      enabled: !sample,
      initialData: sample ? { pages: [sample], pageParams: [null] } : undefined,
      initialPageParam: null as string | null,
      getNextPageParam: (last: ArticleListPage, _pages, _param, cursors) =>
        sample || cursors.includes(last.nextCursor) ? null : last.nextCursor,
      queryFn: async ({ pageParam, signal }): Promise<ArticleListPage> => {
        const params = new URLSearchParams({ locale, limit: '10' });
        if (pageParam) params.set('cursor', pageParam);
        const response = await fetch(`/api/articles?${params}`, { signal });
        if (!response.ok) throw new Error('articleFeed.loadFailed');
        return response.json() as Promise<ArticleListPage>;
      },
      staleTime: 60_000,
      retry: false,
    });
  const items = useMemo(() => flatten(data?.pages ?? []), [data]);
  const count = data?.pages[0]?.totalCount ?? (hasNextPage ? null : items.length);
  const current = Math.min(
    Math.floor(index / columns),
    Math.max(0, Math.ceil(items.length / columns) - 1),
  );
  const left = items[current * columns],
    right = single ? undefined : items[current * columns + 1];
  const canAdvance =
    !!(single ? left : right) && ((current + 1) * columns < items.length || hasNextPage);
  const label = t('notesOpen');
  const spread = useMemo(
    () =>
      left
        ? {
            locale,
            index: current,
            left: entry(left, label),
            right: right ? entry(right, label) : null,
          }
        : null,
    [left, right, current, label, locale],
  );
  useEffect(() => {
    onPage?.(spread);
  }, [spread, onPage]);

  /** 커서 경계가 홀수 번째 글에 걸리면 다음 묶음의 첫 글까지 같은 펼침면에 담습니다. */
  useEffect(() => {
    if (!single && !right && hasNextPage && !isFetching && !isError)
      void fetchNextPage({ cancelRefetch: false });
  }, [single, right, hasNextPage, isFetching, isError, fetchNextPage]);

  /** 불러오기에 실패하면 현재 장을 유지합니다. 한 쪽만 남았을 때는 왼쪽 링크로 초점을 옮깁니다. */
  const turn = async (direction: 1 | -1) => {
    if (isFetching || (direction === -1 ? current === 0 : !canAdvance)) return;
    const target = (current + direction) * columns;
    let entries = items;
    if (target >= entries.length) {
      const result = await fetchNextPage({ cancelRefetch: false });
      if (!panel.current || result.isError || !result.data) return;
      entries = flatten(result.data.pages);
      if (!entries[target]) return;
    }
    if (book.current?.contains(document.activeElement) && (single || !entries[target + 1]?.slug)) {
      const first = book.current.querySelector('a');
      (first && entries[target]?.slug ? first : panel.current)?.focus();
    }
    sound.rustle();
    setIndex(target);
  };

  /** 브라우저의 뒤로 가기 단축키는 그대로 두고 방향키로만 장을 넘깁니다. */
  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.metaKey || event.ctrlKey || !spread) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    void turn(event.key === 'ArrowLeft' ? -1 : 1);
  };

  /** 도중에 책 바깥으로 벗어나더라도 손을 뗀 좌표까지 잽니다. */
  const begin = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    swiped.current = false;
    const anchor = event.target instanceof Element ? event.target.closest('a') : null;
    (anchor ?? event.currentTarget).setPointerCapture(event.pointerId);
    gesture.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
  };
  /** 한 번 쓸면 한 장만 넘깁니다. */
  const finish = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    gesture.current = null;
    const direction = turnDirection(event.clientX - start.x, event.clientY - start.y);
    swiped.current = direction !== 0;
    if (direction && spread) void turn(direction);
  };
  return (
    <LabViewer title={t('notesTitle')} className={viewer} onClose={onClose} onKeyDown={onKeyDown}>
      <div
        className={gestureArea}
        onClickCapture={event => {
          // 브라우저가 손을 뗀 뒤 합성한 클릭만 막고 키보드나 보조기기의 클릭은 유지합니다.
          if (swiped.current && event.detail > 0) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onPointerDown={begin}
        onPointerUp={finish}
        onPointerCancel={() => {
          gesture.current = null;
        }}
      >
        <div
          ref={book}
          aria-live="polite"
          className={surface}
          style={single ? singleSize : spreadSize}
        >
          {spread && <Paper content={spread.left} onRead={onRead} />}
          {spread?.right && <Paper content={spread.right} onRead={onRead} />}
        </div>
      </div>
      <footer className={controls} ref={panel} tabIndex={-1}>
        {isFetching && (
          <p role="status" className={notice}>
            {t('notesLoading')}
          </p>
        )}
        {isError && (!isFetchNextPageError || (current + 1) * columns >= items.length) && (
          <p role="alert" className={notice}>
            {t('notesError')}{' '}
            <button
              type="button"
              className={retry}
              onClick={() => {
                panel.current?.focus();
                if (!isFetchNextPageError) void refetch();
                else if (right) void turn(1);
                else void fetchNextPage();
              }}
            >
              {t('notesRetry')}
            </button>
          </p>
        )}
        {!spread && !isFetching && !isError && <p className={notice}>{t('notesEmpty')}</p>}
        {spread && (
          <div className={row}>
            <button
              type="button"
              aria-label={t('notesPrev')}
              aria-disabled={isFetching || current === 0}
              className={arrow}
              onClick={() => void turn(-1)}
            >
              ←
            </button>
            <span>
              {current + 1}
              {count != null && ` / ${Math.ceil(count / columns)}`}
            </span>
            <button
              type="button"
              aria-label={t('notesNext')}
              aria-disabled={isFetching || !canAdvance}
              className={arrow}
              onClick={() => void turn(1)}
            >
              →
            </button>
          </div>
        )}
      </footer>
    </LabViewer>
  );
};

const viewer = css({
  color: '[#fff0cd]',
  background:
    '[linear-gradient(180deg,rgba(23,14,12,.94),transparent 16%),radial-gradient(ellipse at center,transparent 57%,rgba(25,13,8,.6))]',
});
const gestureArea = css({
  position: 'absolute',
  inset: '0',
  touchAction: 'pan-y',
  cursor: 'grab',
  _active: { cursor: 'grabbing' },
});
const controls = css({
  position: 'absolute',
  bottom: '[max(.6rem,env(safe-area-inset-bottom))]',
  display: 'flex',
  alignItems: 'center',
  flexDirection: 'column',
  gap: '2',
  maxWidth: '[95vw]',
});
const pill = {
  bg: '[rgb(46 27 19)]',
  border: '[1px solid #deb777]',
  fontSize: 'sm',
  fontWeight: 'bold',
  borderRadius: 'full',
  boxShadow: '[0 4px 10px #2d140c40]',
} as const;
const row = css(pill, {
  display: 'flex',
  gap: '[clamp(.4rem,2vw,1rem)]',
  alignItems: 'center',
  padding: '1',
  fontVariantNumeric: 'tabular-nums',
});
const notice = css(pill, { px: '4', py: '2' });
const retry = css({ cursor: 'pointer', textDecoration: 'underline' });
const arrow = css({
  cursor: 'pointer',
  width: '[2.75rem]',
  height: '[2.75rem]',
  fontSize: 'xl',
  borderRadius: 'full',
  _disabled: { opacity: 0.4, cursor: 'default' },
  '&[aria-disabled="false"]:hover': { bg: '[#664630]' },
});
const surface = css({
  position: 'absolute',
  left: '[50%]',
  transform: '[translate(-50%,-50%)]',
  display: 'grid',
});
const paper = css({ position: 'relative' });
const read = css({
  position: 'absolute',
  left: '[50%]',
  transform: '[translate(-50%,-50%)]',
  width: '[90%]',
  height: '[max(2.75rem,13%)]',
  borderRadius: '[.45rem]',
  cursor: 'pointer',
  color: '[#532408]',
  _hover: { backgroundColor: '[rgba(130,56,10,.08)]' },
  _focusVisible: { boxShadow: '[0 0 0 3px #fff4d3]' },
});
