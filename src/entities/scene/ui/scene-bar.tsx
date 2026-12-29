import { useTranslations } from 'next-intl';
import React, { type ComponentProps, type ReactNode } from 'react';
import { css } from 'styled-system/css';

import { useSceneMenu } from '@/entities/scene/lib/use-scene-menu';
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
  /** 3D를 그리지 못한 화면이면 참입니다. 메뉴가 마을 대신 글 화면으로 이어집니다. */
  isSceneless?: boolean;
  /** 같은 내용을 글로 보여 주는 주소입니다. */
  readingHref: SceneHref;
  /** 설정 버튼입니다. 좁은 화면에서는 메뉴도 그 안에 있습니다. */
  settings?: ReactNode;
};

/**
 * 3D 화면의 위쪽입니다. 오른쪽에 메뉴, 보기 전환, 설정이 있습니다. 메뉴는 넓은 화면에서만 펼치고 좁으면 설정 창에 넣습니다.
 * 왼쪽은 전역 헤더의 로고 자리이고, 가까이 들여다볼 때는 물러나는 화살표가 대신합니다.
 */
export const SceneBar = ({
  back,
  exit,
  isSceneless = false,
  readingHref,
  settings,
}: SceneBarProps) => {
  const t = useTranslations('Scene');

  return (
    <>
      <div aria-hidden="true" className={shadeClass} />
      <nav aria-label={t('menu')} className={barClass} data-scene-back={back ? '' : undefined}>
        {back ? (
          <button
            aria-label={back.label}
            className={sceneIconButtonClass}
            onClick={back.onBack}
            type="button"
          >
            <ArrowUpIcon aria-hidden="true" className={backIconClass} color="current" size={26} />
          </button>
        ) : exit && !isSceneless ? (
          <Link className={exitClass} data-scene-exit="" href={exit.href} prefetch={false}>
            {exit.label}
          </Link>
        ) : null}
        <div className={actionsClass}>
          <SceneMenu isSceneless={isSceneless} />
          <SceneModeToggle href={readingHref} />
          {settings}
        </div>
      </nav>
    </>
  );
};

/** 물건을 고르거나 물러날 때도 건물 메뉴는 그대로 둡니다. 언어나 이동할 화면이 바뀌면 다시 만듭니다. */
const SceneMenu = React.memo(({ isSceneless }: { isSceneless: boolean }) => {
  const menu = useSceneMenu(isSceneless);

  return (
    <ul className={menuClass}>
      {menu.map(({ href, id, label }) => (
        <li key={id}>
          <Link className={menuLinkClass} href={href} prefetch={false}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
});
SceneMenu.displayName = 'SceneMenu';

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

/* 위에 얹힌 전역 헤더와 같은 높이입니다. */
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

/* 글 화면의 메뉴와 간격이 같아, 화면을 바꿔도 항목이 제자리에 있습니다. */
const menuClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2',
  mr: '2',
  pr: '4',
  borderRight: '[1px solid rgb(255 255 255 / 0.4)]',
  _tabletDown: { display: 'none' },
});

const menuLinkClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '10',
  px: '3',
  borderRadius: 'full',
  color: 'white',
  fontSize: 'sm',
  fontWeight: 'semibold',
  letterSpacing: '[0.04em]',
  textShadow: '[0 1px 5px rgb(0 0 0 / 0.5)]',
  pointerEvents: 'auto',
  transition: '[background-color 160ms ease-out]',
  '@media (hover: hover)': { _hover: { backgroundColor: '[rgb(255 255 255 / 0.16)]' } },
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
  _motionReduce: { transition: '[none]' },
});

const actionsClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: { base: '1', md: '2' },
  ml: 'auto',
});
