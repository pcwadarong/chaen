import React, { type ComponentProps, type ReactNode, type Ref } from 'react';
import { css, cx } from 'styled-system/css';

import { sceneGlassPillClass, sceneGlassThemeClass } from '@/entities/scene/ui/scene-glass';
import { Link } from '@/i18n/navigation';

type SceneFootProps = {
  /** 한 번에 하나만 놓습니다. */
  children?: ReactNode;
  /** 다른 창이 덮는 동안에는 자리를 지킨 채 숨깁니다. 창을 닫을 때 초점이 돌아올 버튼이 남습니다. */
  isCovered?: boolean;
};

/**
 * 3D 화면의 아래 가운데입니다. 앞에 있는 것의 버튼과 안내가 모두 이 한 자리에 뜹니다.
 */
export const SceneFoot = ({ children, isCovered = false }: SceneFootProps) => (
  <div aria-live="polite" className={footClass} data-covered={isCovered}>
    {children}
  </div>
);

type SceneActionProps = {
  /** 앞에 있는 것의 이름입니다. 화면에는 보이지 않고 보조 기술에만 읽어 줍니다. */
  about?: string;
  /** 할 일입니다. */
  children: ReactNode;
} & (
  | {
      href: ComponentProps<typeof Link>['href'];
      onClick?: ComponentProps<typeof Link>['onClick'];
      viewTransition?: boolean;
      onAct?: undefined;
      ref?: undefined;
    }
  | { href?: undefined; onAct: () => void; opensDialog?: boolean; ref?: Ref<HTMLButtonElement> }
);

/**
 * 앞에 있는 것으로 할 수 있는 일입니다. 누르거나 E 키로 씁니다. 키는 화면이 듣습니다.
 */
export const SceneAction = (props: SceneActionProps) => {
  const label = (
    <>
      <kbd aria-hidden="true" className={keyClass}>
        E
      </kbd>
      {props.children}
    </>
  );
  const name =
    props.about && typeof props.children === 'string'
      ? `${props.about} ${props.children}`
      : undefined;

  return props.href !== undefined ? (
    <Link
      aria-label={name}
      className={actionClass}
      href={props.href}
      onClick={props.onClick}
      prefetch={false}
      viewTransition={props.viewTransition}
    >
      {label}
    </Link>
  ) : (
    <button
      aria-haspopup={props.opensDialog ? 'dialog' : undefined}
      aria-label={name}
      className={actionClass}
      onClick={event => {
        // E로 연 창을 닫아도 이 버튼으로 돌아옵니다.
        event.currentTarget.focus({ preventScroll: true });
        props.onAct();
      }}
      ref={props.ref}
      type="button"
    >
      {label}
    </button>
  );
};

/** 누를 수 없는 안내입니다. */
export const SceneNotice = ({
  children,
  isHidden,
}: {
  children: ReactNode;
  /** 보조 기술에 다른 곳에서 읽어 주면 참입니다. */
  isHidden?: boolean;
}) => (
  <p
    aria-hidden={isHidden}
    className={cx(sceneGlassThemeClass, sceneGlassPillClass, noticeClass, appearClass)}
  >
    {children}
  </p>
);

/* 터치 기기에서는 조이스틱과 점프 버튼 위에 두고, 가로로 들면 낮아서 그 사이에 둡니다. */
const footClass = css({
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
  '@media (any-pointer: coarse) and (orientation: landscape)': {
    bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  },
});

const appearClass = css({
  opacity: '1',
  translate: '[0 0]',
  transition: '[opacity 200ms ease-out, translate 200ms cubic-bezier(0.23, 1, 0.32, 1)]',
  '@starting-style': { opacity: '0', translate: '[0 8px]' },
  _motionReduce: { transition: '[none]' },
});

const actionClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2.5',
  minHeight: '12',
  pl: '3',
  pr: '5',
  borderRadius: 'full',
  border: '[1.5px solid rgb(255 255 255 / 0.28)]',
  backgroundColor: '[rgb(38 38 43 / 0.94)]',
  boxShadow: '[0 0.3rem 1.2rem rgb(39 39 42 / 0.28)]',
  color: 'white',
  fontWeight: 'semibold',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  pointerEvents: 'auto',
  opacity: '1',
  translate: '[0 0]',
  transition:
    '[opacity 200ms ease-out, translate 200ms cubic-bezier(0.23, 1, 0.32, 1), scale 120ms ease-out]',
  '@starting-style': { opacity: '0', translate: '[0 8px]' },
  _active: { scale: '[0.97]' },
  '@media (hover: hover)': { _hover: { backgroundColor: 'zinc.900' } },
  '@media (pointer: coarse)': { pl: '5' },
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
  _motionReduce: { transition: '[none]' },
});

const keyClass = css({
  display: 'grid',
  placeItems: 'center',
  width: '7',
  height: '7',
  borderRadius: 'full',
  backgroundColor: '[rgb(255 255 255 / 0.2)]',
  fontFamily: '[inherit]',
  fontSize: 'sm',
  // 키보드 없이 쓰는 기기입니다.
  '@media (pointer: coarse)': { display: 'none' },
});

const noticeClass = css({
  px: '5',
  py: '2.5',
  fontWeight: 'medium',
  textAlign: 'center',
  wordBreak: 'keep-all',
});
