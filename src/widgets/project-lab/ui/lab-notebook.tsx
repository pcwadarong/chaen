'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';
import { useLocale, useTranslations } from 'use-intl';

import { isNotebookThumbnail } from '@/entities/article/lib/notebook-thumbnail';
import type { ArticleListItem, ArticleListPage } from '@/entities/article/model/types';
import { sceneGlassPillClass, sceneGlassThemeClass } from '@/entities/scene/ui/scene-glass';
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
  rowsTop,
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
/** 종이에 적힌 줄과 누르는 자리를 같은 높이에 둡니다. */
const rowsPlace = (titled: boolean) => ({
  top: `${100 * rowsTop(titled)}%`,
  height: `${100 * NOTEBOOK.rows * NOTEBOOK.rowHeight}%`,
  gridTemplateRows: `repeat(${NOTEBOOK.rows}, 1fr)`,
});

/** 실제 링크와 그림에 같은 글 주소와 제목을 사용합니다. */
const entry = (item: ArticleListItem): NotebookEntry => {
  const path = item.thumbnail_url?.trim();
  const thumbnail = path?.startsWith('/') ? path : normalizeImageUrl(path);
  return {
    title: item.title,
    date: formatYearMonthDay(item.publish_at),
    thumbnail:
      thumbnail && isNotebookThumbnail(thumbnail)
        ? `/api/articles/${encodeURIComponent(item.id)}/thumbnail`
        : thumbnail
          ? createImageViewerUrl(thumbnail)
          : null,
    href: item.slug?.trim() ? `/articles/${resolvePublicContentPathSegment(item)}` : null,
  };
};

/** 왼쪽 첫 줄부터 세어 초점이 있는 줄을 찾습니다. 책 바깥에 있으면 -1입니다. */
const focusedSlot = (book: HTMLElement) => {
  const item = document.activeElement?.closest('li');
  const rows = item?.parentElement;
  if (!item || !rows || !book.contains(rows)) return -1;
  return (
    Array.from(rows.children).indexOf(item) +
    Array.from(book.children).indexOf(rows.parentElement as Element) * NOTEBOOK.rows
  );
};

/** 왼쪽 첫 줄부터 세어 그 줄의 링크를 찾습니다. */
const linkAt = (book: HTMLElement, slot: number) =>
  book
    .querySelectorAll('ul')
    [Math.floor(slot / NOTEBOOK.rows)]?.children[slot % NOTEBOOK.rows]?.querySelector('a');

/** 그림에 적힌 줄을 키보드, 화면낭독기와 터치로 열 수 있도록 줄 전체에 링크를 겹칩니다. */
const Paper = ({
  entries,
  first,
  titled,
  onMark,
  onRead,
}: {
  entries: NotebookEntry[];
  /** 이 쪽의 첫 줄 번호입니다. */
  first: number;
  titled: boolean;
  onMark: React.Dispatch<React.SetStateAction<number | null>>;
  onRead: (slug: string) => void;
}) => (
  <div className={paper}>
    <ul className={rows} style={rowsPlace(titled)}>
      {entries.map(({ title, date, href }, row) => {
        const slot = first + row;
        const mark = () => onMark(slot);
        const unmark = () => onMark(now => (now === slot ? null : now));
        const text = (
          <span className={css({ srOnly: true })}>
            {title} {date && <time dateTime={date}>{date}</time>}
          </span>
        );
        return (
          // 넘긴 뒤에도 초점이 같은 줄에 남도록 글이 아니라 줄 번호를 키로 씁니다.
          <li key={slot}>
            {href ? (
              <Link
                href={href}
                draggable={false}
                prefetch={false}
                className={read}
                aria-haspopup="dialog"
                onFocus={mark}
                onBlur={unmark}
                onPointerEnter={event => {
                  if (event.pointerType === 'mouse') mark();
                }}
                onPointerLeave={unmark}
                onClick={event => {
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  onRead(href.slice('/articles/'.length));
                }}
              >
                {text}
              </Link>
            ) : (
              text
            )}
          </li>
        );
      })}
    </ul>
  </div>
);

/** API가 겹치는 글을 돌려주어도 한 글은 한 번만 보여 줍니다. */
const flatten = (pages: ArticleListPage[]) => dedupeById(pages.flatMap(page => page.items));

/** 한 쪽에 네 글씩 손글씨 목차로 보여 주고, 현재 펼침면에 필요한 묶음까지만 가져옵니다. */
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
  // 형광펜을 칠할 줄입니다. 넘겨도 커서와 초점은 같은 자리에 남으므로 글이 아니라 줄을 기억합니다.
  const [marked, setMarked] = useState<number | null>(null);
  const [query] = useState(() => window.matchMedia?.(portrait));
  const [single, setSingle] = useState(!!query?.matches);
  useEffect(() => {
    if (!query) return;
    /** 오른쪽 링크가 사라지기 전에 남는 링크로 초점을 옮기고, 읽던 글을 한 쪽에 표시합니다. */
    const resize = () => {
      if (query.matches && book.current?.contains(document.activeElement)) {
        const slot = focusedSlot(book.current);
        const onRight = slot >= NOTEBOOK.rows;
        setIndex(i => i - (i % (2 * NOTEBOOK.rows)) + (onRight ? NOTEBOOK.rows : 0));
        if (onRight) (linkAt(book.current, slot - NOTEBOOK.rows) ?? panel.current)?.focus();
      }
      setSingle(query.matches);
    };
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
  }, [query]);
  const perPage = (single ? 1 : 2) * NOTEBOOK.rows;
  const { data, isFetching, isError, isFetchNextPageError, refetch, fetchNextPage, hasNextPage } =
    useInfiniteQuery({
      queryKey: articles.notebook(locale, !!sample),
      enabled: !sample,
      initialData: sample ? { pages: [sample], pageParams: [null] } : undefined,
      initialPageParam: null as string | null,
      getNextPageParam: (last: ArticleListPage, _pages, _param, cursors) =>
        sample || cursors.includes(last.nextCursor) ? null : last.nextCursor,
      queryFn: async ({ pageParam, signal }): Promise<ArticleListPage> => {
        const params = new URLSearchParams({ locale, limit: '16' });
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
    Math.floor(index / perPage),
    Math.max(0, Math.ceil(items.length / perPage) - 1),
  );
  const start = current * perPage;
  const isFull = items.length >= start + perPage;
  const canAdvance = isFull && (items.length > start + perPage || hasNextPage);
  const heading = t('notesHeading');
  const contents = useMemo(() => {
    const entries = items.slice(start, start + perPage).map(entry);
    if (!entries.length) return null;
    return {
      locale,
      index: current,
      heading: current === 0 ? heading : null,
      left: entries.slice(0, NOTEBOOK.rows),
      right: entries.slice(NOTEBOOK.rows),
    };
  }, [items, start, perPage, current, heading, locale]);
  const spread = useMemo(() => contents && { ...contents, marked }, [contents, marked]);
  useEffect(() => {
    onPage?.(spread);
  }, [spread, onPage]);

  /** 커서 경계가 펼침면 중간에 걸리면 다음 묶음에서 이어 받아 빈 줄을 채웁니다. */
  useEffect(() => {
    if (items.length && !isFull && hasNextPage && !isFetching && !isError)
      void fetchNextPage({ cancelRefetch: false });
  }, [items.length, isFull, hasNextPage, isFetching, isError, fetchNextPage]);

  /** 불러오기에 실패하면 현재 장을 유지합니다. 새 장에 같은 줄이 없으면 첫 줄로 초점을 옮깁니다. */
  const turn = async (direction: 1 | -1) => {
    if (isFetching || (direction === -1 ? current === 0 : !canAdvance)) return;
    const target = (current + direction) * perPage;
    let entries = items;
    if (target >= entries.length) {
      const result = await fetchNextPage({ cancelRefetch: false });
      if (!panel.current || result.isError || !result.data) return;
      entries = flatten(result.data.pages);
      if (!entries[target]) return;
    }
    const slot = book.current ? focusedSlot(book.current) : -1;
    if (book.current && slot >= 0 && !entries[target + slot]?.slug)
      ((entries[target]?.slug && linkAt(book.current, 0)) || panel.current)?.focus();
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
        <div ref={book} className={surface} style={single ? singleSize : spreadSize}>
          {contents &&
            (single ? [contents.left] : [contents.left, contents.right]).map((entries, side) => (
              <Paper
                key={side}
                entries={entries}
                first={side * NOTEBOOK.rows}
                titled={side === 0 && !!contents.heading}
                onMark={setMarked}
                onRead={onRead}
              />
            ))}
        </div>
      </div>
      <footer className={controls} ref={panel} tabIndex={-1}>
        {isFetching && (
          <p role="status" className={cx(glass, notice)}>
            {t('notesLoading')}
          </p>
        )}
        {isError && (!isFetchNextPageError || start + perPage >= items.length) && (
          <p role="alert" className={cx(glass, notice)}>
            {t('notesError')}{' '}
            <button
              type="button"
              className={retry}
              onClick={() => {
                panel.current?.focus();
                if (!isFetchNextPageError) void refetch();
                else if (isFull) void turn(1);
                else void fetchNextPage();
              }}
            >
              {t('notesRetry')}
            </button>
          </p>
        )}
        {!spread && !isFetching && !isError && (
          <p className={cx(glass, notice)}>{t('notesEmpty')}</p>
        )}
        {spread && (
          <div className={cx(glass, row)}>
            <button
              type="button"
              aria-label={t('notesPrev')}
              aria-disabled={isFetching || current === 0}
              className={arrow}
              onClick={() => void turn(-1)}
            >
              ←
            </button>
            <span aria-live="polite">
              {current + 1}
              {count != null && ` / ${Math.ceil(count / perPage)}`}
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

const glass = cx(sceneGlassThemeClass, sceneGlassPillClass);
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
const row = css({
  display: 'flex',
  gap: '2',
  alignItems: 'center',
  padding: '1',
  fontSize: 'sm',
  fontWeight: 'semibold',
  fontVariantNumeric: 'tabular-nums',
});
const notice = css({ px: '5', py: '2.5', fontSize: 'sm', fontWeight: 'medium' });
const retry = css({ cursor: 'pointer', textDecoration: 'underline' });
const arrow = css({
  cursor: 'pointer',
  width: '11',
  height: '11',
  fontSize: 'xl',
  borderRadius: 'full',
  '&[aria-disabled="true"]': { opacity: '0.4', cursor: 'default' },
  '@media (hover: hover)': {
    '&[aria-disabled="false"]:hover': { backgroundColor: 'surfaceMuted' },
  },
});
const surface = css({
  position: 'absolute',
  left: '[50%]',
  transform: '[translate(-50%,-50%)]',
  display: 'grid',
});
const paper = css({ position: 'relative' });
const rows = css({
  position: 'absolute',
  left: '[4%]',
  width: '[92%]',
  display: 'grid',
  listStyle: 'none',
});
const read = css({
  display: 'block',
  height: 'full',
  borderRadius: 'lg',
  cursor: 'pointer',
  _focusVisible: { boxShadow: '[inset 0 0 0 3px #994f32]' },
});
