'use client';

import React, { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { TicketForm } from '@/features/gallery-ticket/ui/ticket-form';
import { viewportMediaQuery } from '@/shared/config/responsive';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { Modal } from '@/shared/ui/modal/modal';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { layoutCatalogColumns } from '@/widgets/gallery-room/model/catalog-columns';
import type { FrameRect } from '@/widgets/gallery-room/model/frame-rect';
import { useCurrentSection } from '@/widgets/gallery-room/model/use-current-section';
import { GalleryArtworkDialog } from '@/widgets/gallery-room/ui/gallery-artwork-dialog';

/** 종류 하나와, 방문자가 볼 수 있는 그 종류의 작품입니다. */
export type GalleryCatalogKind = { hallId: GalleryHallId; items: GalleryRoomItem[]; name: string };

type GalleryCatalogProps = {
  /** 처음 보여줄 종류입니다. 전시실에서 넘어왔거나, 방금 코드로 연 종류입니다. */
  initialHallId?: GalleryHallId;
  kinds: readonly GalleryCatalogKind[];
};

/** 좁은 화면, 태블릿, 넓은 화면의 줄 수입니다. 아래 스타일의 `--n`과 같아야 합니다. */
const COLUMN_COUNTS = [2, 3, 4] as const;
const IMAGE_SIZES = `${viewportMediaQuery.desktopUp} 22vw, ${viewportMediaQuery.tabletUp} 32vw, 48vw`;

const round = (value: number) => Math.round(value * 10000) / 10000;

/**
 * 줄 수마다의 자리를 CSS 변수로 적습니다. 화면 폭에 맞는 것은 CSS가 고릅니다.
 */
const buildLayoutStyles = (items: readonly GalleryRoomItem[]) => {
  const aspects = items.map(({ aspect }) => aspect);
  const layouts = COLUMN_COUNTS.map(count => ({ count, ...layoutCatalogColumns(aspects, count) }));

  return {
    list: Object.fromEntries(
      layouts.map(({ bottoms, count }) => [
        `--h${count}`,
        `max(${bottoms
          .map(({ gaps, height }) => `${round(height)} * var(--column) + ${gaps} * var(--gap)`)
          .join(', ')})`,
      ]),
    ) as CSSProperties,
    tiles: items.map(
      ({ aspect }, index) =>
        Object.fromEntries([
          ['--aspect', round(aspect)],
          ...layouts.flatMap(({ count, tiles }) => [
            [`--c${count}`, tiles[index].column],
            [`--y${count}`, round(tiles[index].height)],
            [`--k${count}`, tiles[index].gaps],
          ]),
        ]) as CSSProperties,
    ),
  };
};

type KindSectionProps = {
  kind: GalleryCatalogKind;
  /** 앞 종류까지의 작품 수입니다. 작품 번호는 종류를 넘어 이어집니다. */
  offset: number;
  onOpen: (index: number, rect: FrameRect) => void;
  sectionRef: (element: HTMLElement | null) => void;
};

/**
 * 종류 하나의 작품을 자르지 않고 여러 줄로 쌓습니다.
 */
const KindSection = ({ kind: { items, name }, offset, onOpen, sectionRef }: KindSectionProps) => {
  const t = useTranslations('Gallery');
  const styles = useMemo(() => buildLayoutStyles(items), [items]);

  return (
    <section aria-label={name} className={sectionClass} ref={sectionRef} tabIndex={-1}>
      <h2 className={srOnlyClass}>{name}</h2>
      <ul className={listClass} style={styles.list}>
        {items.map((item, index) => {
          const number = offset + index;

          return (
            <li className={tileClass} key={item.id} style={styles.tiles[index]}>
              <button
                className={tileButtonClass}
                onClick={event => onOpen(number, event.currentTarget.getBoundingClientRect())}
                type="button"
              >
                {/* 권한을 확인하는 비공개 응답이 이미지 최적화 캐시에 남지 않도록 원본 주소를 그대로 씁니다. */}
                <img
                  alt={item.title || t('artworkLabel', { index: number + 1 })}
                  className={imageClass}
                  decoding="async"
                  draggable={false}
                  loading="lazy"
                  onContextMenu={event => event.preventDefault()}
                  sizes={IMAGE_SIZES}
                  src={item.wallSrc}
                  srcSet={`${item.thumbSrc} 640w, ${item.wallSrc} 1080w`}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

/**
 * 볼 수 있는 작품을 종류 순서대로 한 페이지에 늘어놓습니다. 옆의 종류 이름은 그 차례가 오면 진해집니다.
 * 볼 수 없는 종류는 이름도 나오지 않습니다.
 */
export const GalleryCatalog = ({ initialHallId, kinds }: GalleryCatalogProps) => {
  const t = useTranslations('Gallery');
  const reducedMotion = usePrefersReducedMotion();
  const { current, goTo, register, showFrom } = useCurrentSection(kinds.length);
  const [opened, setOpened] = useState<{ index: number; rect: FrameRect } | null>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const [isTicketOpen, setIsTicketOpen] = useState(false);
  const items = useMemo(() => kinds.flatMap(kind => kind.items), [kinds]);
  const initialIndex = kinds.findIndex(({ hallId }) => hallId === initialHallId);

  useEffect(() => {
    if (initialIndex > 0) showFrom(initialIndex);
  }, [initialIndex, showFrom]);

  return (
    <div className={catalogClass}>
      <div className={sideClass}>
        {kinds.length > 1 ? (
          <nav aria-label={t('kinds')}>
            <ul className={kindListClass}>
              {kinds.map(({ hallId, name }, index) => (
                <li key={hallId}>
                  <button
                    aria-current={index === current ? 'true' : undefined}
                    className={kindClass}
                    onClick={() => goTo(index, reducedMotion ? 'instant' : 'smooth')}
                    type="button"
                  >
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        ) : (
          // 같은 이름의 숨은 제목이 작품 앞에 있어, 두 번 읽히지 않게 합니다.
          <p aria-hidden="true" className={onlyKindClass}>
            {kinds[0]?.name}
          </p>
        )}
        <button
          aria-haspopup="dialog"
          className={ticketButtonClass}
          onClick={() => setIsTicketOpen(true)}
          type="button"
        >
          {t('openTicket')}
        </button>
      </div>
      <div className={sectionsClass}>
        {kinds.map((kind, index) => (
          <KindSection
            key={kind.hallId}
            kind={kind}
            offset={kinds.slice(0, index).reduce((sum, before) => sum + before.items.length, 0)}
            onOpen={(number, rect) => setOpened({ index: number, rect })}
            sectionRef={element => register(index, element)}
          />
        ))}
      </div>
      <GalleryArtworkDialog
        index={opened?.index ?? -1}
        isOpen={opened !== null}
        items={items}
        onClose={() => setOpened(null)}
        onMove={step =>
          setOpened(
            state =>
              state && {
                ...state,
                index: Math.min(items.length - 1, Math.max(0, state.index + step)),
              },
          )
        }
        originRect={reducedMotion ? null : (opened?.rect ?? null)}
      />
      <Modal
        ariaLabel={t('ticketLabel')}
        closeAriaLabel={t('closeTicket')}
        initialFocusRef={codeInputRef}
        isOpen={isTicketOpen}
        onClose={() => setIsTicketOpen(false)}
      >
        <TicketForm className={ticketFormClass} inputRef={codeInputRef} isReading />
      </Modal>
    </div>
  );
};

const catalogClass = css({
  _desktopUp: {
    display: 'grid',
    gridTemplateColumns: '[11.75rem minmax(0, 1fr)]',
    alignItems: 'start',
  },
});

/* 좁은 화면에서는 이름이 한 줄로 전역 메뉴 아래에 붙고, 넓은 화면에서는 왼쪽에 서서 코드 입력을 바닥에 둡니다. */
const sideClass = css({
  position: 'sticky',
  top: '[var(--global-nav-docked-top, 0px)]',
  zIndex: '1',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '4',
  background: 'surface',
  pb: '2',
  _desktopUp: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    height: '[calc(100dvh - var(--global-nav-height, 5.5rem))]',
    pt: '3',
    pb: '6',
  },
});

const kindListClass = css({
  display: 'flex',
  columnGap: '4',
  _desktopUp: { flexDirection: 'column' },
});

const kindClass = css({
  minHeight: '11',
  color: 'muted',
  fontSize: 'lg',
  cursor: 'pointer',
  transition: '[color 200ms ease]',
  _hover: { color: 'text' },
  '&[aria-current="true"]': { color: 'text', fontWeight: 'semibold' },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
  _motionReduce: { transition: '[none]' },
  _desktopUp: { minHeight: '9', fontSize: 'xl' },
});

const onlyKindClass = css({
  fontSize: 'lg',
  fontWeight: 'semibold',
  _desktopUp: { fontSize: 'xl' },
});

const ticketButtonClass = css({
  flexShrink: '0',
  minHeight: '11',
  color: 'muted',
  fontSize: 'sm',
  cursor: 'pointer',
  _hover: { color: 'text' },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const ticketFormClass = css({ width: '[min(28rem, calc(100vw - 2rem))]', pt: '10' });

const sectionsClass = css({
  display: 'grid',
  gridTemplateColumns: '[minmax(0, 1fr)]',
  rowGap: { base: '12', md: '20' },
  minWidth: '0',
  _desktopUp: { pt: '3' },
});

/* 줄 폭을 섹션 폭(`cqw`)에서 구하려고 컨테이너로 둡니다. 이름을 눌러 오면 붙어 있는 이름 줄 아래에서 멈춥니다. */
const sectionClass = css({
  containerType: 'inline-size',
  scrollMarginTop: '[calc(var(--global-nav-height, 5.5rem) + 4rem)]',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[4px]' },
  _desktopUp: { scrollMarginTop: '[calc(var(--global-nav-height, 5.5rem) + 0.75rem)]' },
});

const listClass = css({
  '--gap': '0.5rem',
  '--n': '2',
  '--column': '[calc((100cqw - (var(--n) - 1) * var(--gap)) / var(--n))]',
  '--height': 'var(--h2)',
  position: 'relative',
  height: '[var(--height)]',
  _tabletUp: { '--gap': '0.75rem', '--n': '3', '--height': 'var(--h3)' },
  _desktopUp: { '--n': '4', '--height': 'var(--h4)' },
});

/* 스크롤해 들어온 작품이 살짝 떠오릅니다. 지원하지 않는 브라우저에서는 그대로 보입니다. */
const tileClass = css({
  '--c': 'var(--c2)',
  '--y': 'var(--y2)',
  '--k': 'var(--k2)',
  position: 'absolute',
  top: '[calc(var(--y) * var(--column) + var(--k) * var(--gap))]',
  left: '[calc(var(--c) * (var(--column) + var(--gap)))]',
  width: '[var(--column)]',
  aspectRatio: '[var(--aspect)]',
  _tabletUp: { '--c': 'var(--c3)', '--y': 'var(--y3)', '--k': 'var(--k3)' },
  _desktopUp: { '--c': 'var(--c4)', '--y': 'var(--y4)', '--k': 'var(--k4)' },
  '@supports (animation-timeline: view())': {
    _motionSafe: {
      animation: '[gallery-tile-rise linear both]',
      animationTimeline: '[view()]',
      animationRange: '[entry 0% entry 45%]',
    },
  },
});

const tileButtonClass = css({
  display: 'block',
  width: 'full',
  height: 'full',
  borderRadius: 'sm',
  overflow: 'hidden',
  background: 'surfaceMuted',
  cursor: 'zoom-in',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const imageClass = css({
  width: 'full',
  height: 'full',
  objectFit: 'cover',
  '@media (hover: hover) and (pointer: fine)': {
    transition: '[filter 200ms ease]',
    _hover: { filter: '[brightness(0.88)]' },
  },
});
