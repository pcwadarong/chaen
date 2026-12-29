import { useTranslations } from 'next-intl';
import React, { type ComponentProps, type ReactNode } from 'react';
import { css } from 'styled-system/css';

import { sceneIconButtonClass } from '@/entities/scene/ui/scene-glass';
import { SceneModeToggle } from '@/entities/scene/ui/scene-mode-toggle';
import { Link } from '@/i18n/navigation';
import { ArrowUpIcon } from '@/shared/ui/icons/app-icons';

type SceneHref = ComponentProps<typeof Link>['href'];

type SceneBarProps = {
  /** 장면 안에서 가까이 들여다보다 물러날 때 넘깁니다. 화살표만 보이고 이름은 보조 기술에만 읽어 줍니다. */
  back?: { label: string; onBack: () => void };
  /** 걸어서 나가는 곳입니다. 걷지 않는 사람도 나갈 수 있게, Tab으로 초점이 왔을 때만 보이는 링크를 둡니다. */
  exit?: { href: SceneHref; label: string };
  /** 3D를 그리지 못해 걸어 나갈 수 없는 화면입니다. 전역 메뉴를 그대로 둡니다. */
  keepsMenu?: boolean;
  /** 같은 내용을 글로 보여 주는 주소입니다. */
  readingHref: SceneHref;
  /** 설정 버튼입니다. */
  settings?: ReactNode;
};

/**
 * 3D 화면의 위쪽입니다. 오른쪽에 보기 전환과 설정이 있고, 왼쪽에는 가까이 들여다볼 때만 물러나는 화살표가 있습니다.
 */
export const SceneBar = ({
  back,
  exit,
  keepsMenu = false,
  readingHref,
  settings,
}: SceneBarProps) => {
  const t = useTranslations('Scene');

  return (
    <>
      <div aria-hidden="true" className={shadeClass} />
      <nav
        aria-label={t('menu')}
        className={barClass}
        data-scene-exit={exit && !keepsMenu ? '' : undefined}
        data-scene-menu={keepsMenu ? '' : undefined}
      >
        {back ? (
          <button
            aria-label={back.label}
            className={sceneIconButtonClass}
            onClick={back.onBack}
            type="button"
          >
            <ArrowUpIcon aria-hidden="true" className={backIconClass} color="current" size={26} />
          </button>
        ) : exit && !keepsMenu ? (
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

/* 위에 얹힌 전역 메뉴와 같은 높이입니다. 전역 메뉴를 두는 화면에서만 오른쪽 끝에 햄버거의 자리를 비웁니다. */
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
    base: '[max(var(--spacing-2), env(safe-area-inset-right))]',
    md: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  },
  '&[data-scene-menu]': {
    pr: {
      base: '[calc(max(var(--spacing-2), env(safe-area-inset-right)) + var(--spacing-11))]',
      md: '[calc(max(var(--spacing-4), env(safe-area-inset-right)) + var(--spacing-12))]',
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

const backIconClass = css({
  flexShrink: '0',
  transform: '[rotate(-90deg)]',
});

const actionsClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: { base: '1', md: '2' },
  ml: 'auto',
});
