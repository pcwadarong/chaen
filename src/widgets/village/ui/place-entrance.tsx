'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useRef } from 'react';
import { css } from 'styled-system/css';

import { Link, useRouter } from '@/i18n/navigation';
import { isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import { PLACE_LINKS } from '@/widgets/village/model/village-entrance';
import type { VillagePlaceId } from '@/widgets/village/model/village-map';

/** 갈 곳의 차례대로 누르는 키입니다. 걷는 왼손에서 바로 닿습니다. */
const ENTER_KEYS = ['E', 'R'] as const;

type PlaceEntranceProps = {
  /** 문 앞에 서 있는 건물입니다. */
  placeId: VillagePlaceId | null;
  /** 마을 안에서 방명록을 열 수 있을 때만 넘깁니다. */
  onOpenGuestbook?: () => void;
  /** 방명록이 열린 동안에는 건물 단축키를 듣지 않습니다. */
  isGuestbookOpen?: boolean;
};

/**
 * 문 앞에 서면 나타나는 입장 안내입니다. 누르거나 E 키로 들어가고, 갈 곳이 둘이면 R 키도 씁니다.
 */
export const PlaceEntrance = ({
  placeId,
  onOpenGuestbook,
  isGuestbookOpen,
}: PlaceEntranceProps) => {
  const t = useTranslations('Village');
  const router = useRouter();
  const guestbookRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!placeId || isGuestbookOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (isTypingTarget(event.target)) return;
      // 한글 자판에서도 되도록 글자가 아닌 자리로 찾습니다.
      const link = PLACE_LINKS[placeId][ENTER_KEYS.findIndex(key => event.code === `Key${key}`)];
      if (link?.id === 'guest' && guestbookRef.current) guestbookRef.current.click();
      else if (link) router.push(link.href);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isGuestbookOpen, placeId, router]);

  return (
    <div aria-live="polite" className={areaClass} data-covered={isGuestbookOpen}>
      {placeId ? (
        <nav aria-label={t(`places.${placeId}`)} className={cardClass} key={placeId}>
          <p className={nameClass}>{t(`places.${placeId}`)}</p>
          {PLACE_LINKS[placeId].map(({ href, id }, index) => {
            const label = (
              <>
                <kbd aria-hidden="true" className={keyClass}>
                  {ENTER_KEYS[index]}
                </kbd>
                {t(`links.${id}`)}
              </>
            );

            return id === 'guest' && onOpenGuestbook ? (
              <button
                aria-haspopup="dialog"
                className={linkClass}
                key={id}
                onClick={event => {
                  // E로 연 경우에도 창을 닫으면 이 버튼으로 돌아옵니다.
                  event.currentTarget.focus({ preventScroll: true });
                  onOpenGuestbook();
                }}
                ref={guestbookRef}
                type="button"
              >
                {label}
              </button>
            ) : (
              <Link className={linkClass} href={href} key={id} prefetch={false}>
                {label}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
};

/* 터치 기기에서는 조이스틱과 점프 버튼 위에 둡니다. */
const areaClass = css({
  position: 'absolute',
  insetInline: '4',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  display: 'flex',
  justifyContent: 'center',
  pointerEvents: 'none',
  '&[data-covered="true"]': { opacity: '0' },
  '@media (any-pointer: coarse)': {
    bottom:
      '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)) + var(--spacing-28))]',
  },
  // 가로로 든 폰은 낮아서, 조이스틱과 점프 버튼 사이에 둡니다.
  '@media (any-pointer: coarse) and (orientation: landscape)': {
    bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  },
});

const cardClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '2',
  p: '2',
  borderRadius: '2xl',
  backgroundColor: '[rgb(20 21 26 / 0.72)]',
  color: 'white',
  pointerEvents: 'auto',
  opacity: '1',
  translate: '[0 0]',
  transition: '[opacity 200ms ease-out, translate 200ms cubic-bezier(0.23, 1, 0.32, 1)]',
  '@starting-style': { opacity: '0', translate: '[0 8px]' },
  _motionReduce: { transition: '[none]' },
});

const nameClass = css({ px: '3', py: '2', fontSize: 'sm', fontWeight: 'semibold' });

const linkClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2',
  minHeight: '11',
  px: '4',
  borderRadius: 'xl',
  backgroundColor: 'white',
  color: 'zinc.900',
  fontSize: 'sm',
  fontWeight: 'semibold',
  whiteSpace: 'nowrap',
  transition: '[scale 120ms ease-out]',
  _active: { scale: '[0.97]' },
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
  _motionReduce: { transition: '[none]' },
});

const keyClass = css({
  px: '1.5',
  borderRadius: 'sm',
  backgroundColor: 'zinc.200',
  fontFamily: '[inherit]',
  fontSize: 'xs',
  // 키보드 없이 쓰는 기기입니다.
  '@media (pointer: coarse)': { display: 'none' },
});
