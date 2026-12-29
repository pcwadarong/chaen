import { useTranslations } from 'next-intl';
import React, { type ComponentProps, type ReactNode } from 'react';
import { css } from 'styled-system/css';

import { SceneModeToggle } from '@/entities/scene/ui/scene-mode-toggle';
import { Link } from '@/i18n/navigation';
import { ArrowUpIcon } from '@/shared/ui/icons/app-icons';

type SceneHref = ComponentProps<typeof Link>['href'];

type SceneBarProps = {
  /** 되돌아갈 곳입니다. 없으면 그 자리에 전역 메뉴의 이름이 보입니다. */
  back?: {
    href: SceneHref;
    /** 갈 곳의 이름입니다. 장면 안에서 물러날 때는 보이지 않고 보조 기술에만 읽어 줍니다. */
    label: string;
    /** 페이지를 옮기지 않고 장면 안에서 물러날 때 넘깁니다. 화살표만 보입니다. */
    onBack?: () => void;
  };
  /** 걸어서 나가는 곳에는 키보드 초점이 올 때만 출구 링크를 표시합니다. */
  exit?: { href: SceneHref; label: string };
  /** 같은 내용을 글로 보여 주는 주소입니다. */
  readingHref: SceneHref;
  /** 설정 버튼입니다. */
  settings?: ReactNode;
};

/**
 * 3D 화면의 위쪽입니다. 왼쪽은 되돌아가기, 오른쪽은 보기 전환과 설정이고, 걸어서 나갈 수 있는 곳은 전역 메뉴 자리를 비웁니다.
 */
export const SceneBar = ({ back, exit, readingHref, settings }: SceneBarProps) => {
  const t = useTranslations('Scene');

  return (
    <>
      <div aria-hidden="true" className={shadeClass} />
      <nav
        aria-label={t('menu')}
        className={barClass}
        data-scene-back={back ? '' : undefined}
        data-scene-exit={exit ? '' : undefined}
      >
        {back ? (
          <Link
            aria-label={back.onBack ? back.label : undefined}
            className={backClass}
            href={back.href}
            onClick={event => {
              if (!back.onBack || event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              back.onBack();
            }}
            prefetch={false}
          >
            <ArrowUpIcon aria-hidden="true" className={backIconClass} color="current" size={26} />
            {back.onBack ? null : back.label}
          </Link>
        ) : exit ? (
          <Link className={exitClass} href={exit.href} prefetch={false}>
            {exit.label}
          </Link>
        ) : null}
        <div className={actionsClass}>
          <SceneModeToggle href={readingHref} />
          {settings}
        </div>
      </nav>
    </>
  );
};

/* 흰 건물이나 밝은 하늘 앞에서도 흰 글자가 읽히게 합니다. */
const shadeClass = css({
  position: 'absolute',
  insetInline: '0',
  top: '0',
  height: '[calc(var(--scene-bleed, 0px) + var(--global-nav-height, 4.5rem) * 1.7)]',
  background:
    '[linear-gradient(to bottom, rgb(28 42 58 / 0.62), rgb(28 42 58 / 0.34) 48%, transparent)]',
  pointerEvents: 'none',
});

/* 위에 얹힌 전역 메뉴와 같은 높이입니다. 오른쪽 끝에는 햄버거의 자리를 비웁니다. */
const barClass = css({
  position: 'absolute',
  top: '[var(--scene-bleed, 0px)]',
  insetInline: '0',
  zIndex: '2',
  boxSizing: 'border-box',
  height: '[var(--global-nav-height, 4.5rem)]',
  pt: '[env(safe-area-inset-top)]',
  pl: {
    base: '[max(var(--spacing-2), env(safe-area-inset-left))]',
    md: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  },
  pr: {
    base: '[calc(max(var(--spacing-2), env(safe-area-inset-right)) + var(--spacing-11))]',
    md: '[calc(max(var(--spacing-4), env(safe-area-inset-right)) + var(--spacing-12))]',
  },
  '&[data-scene-exit]': {
    pr: {
      base: '[max(var(--spacing-2), env(safe-area-inset-right))]',
      md: '[max(var(--spacing-4), env(safe-area-inset-right))]',
    },
  },
  display: 'flex',
  alignItems: 'center',
  pointerEvents: 'none',
});

const exitClass = css({
  '&:not(:focus-visible)': { srOnly: true },
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '11',
  px: '5',
  borderRadius: 'full',
  backgroundColor: '[rgb(38 38 43 / 0.94)]',
  color: 'white',
  fontWeight: 'semibold',
  pointerEvents: 'auto',
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
});

const backClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '1.5',
  minWidth: '12',
  minHeight: '12',
  pl: '1.5',
  pr: '4',
  '&[aria-label]': { px: '1.5' },
  borderRadius: 'full',
  color: 'white',
  fontSize: 'lg',
  fontWeight: 'bold',
  whiteSpace: 'nowrap',
  textShadow: '[0 1px 5px rgb(0 0 0 / 0.5)]',
  pointerEvents: 'auto',
  transition: '[scale 120ms ease-out, background-color 160ms ease-out]',
  _active: { scale: '[0.96]' },
  '@media (hover: hover)': { _hover: { backgroundColor: '[rgb(255 255 255 / 0.16)]' } },
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[1px]' },
  _motionReduce: { transition: '[none]' },
});

const backIconClass = css({
  flexShrink: '0',
  transform: '[rotate(-90deg)]',
  filter: '[drop-shadow(0 1px 2px rgb(0 0 0 / 0.45))]',
});

const actionsClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: { base: '1', md: '2' },
  ml: 'auto',
});
