import { useTranslations } from 'next-intl';
import React, { type ComponentProps } from 'react';
import { css, cx } from 'styled-system/css';

import { sceneGlassPillClass } from '@/entities/scene/ui/scene-glass';
import { Link } from '@/i18n/navigation';

type SceneModeToggleProps = {
  /** 누르면 갈 반대쪽 화면입니다. */
  href: ComponentProps<typeof Link>['href'];
  /** 지금 글로 된 화면이면 참입니다. */
  isReading?: boolean;
};

/**
 * 3D와 글 화면을 오가는 알약입니다. 장면 위에서는 유리로, 글 화면에서는 테두리로 보입니다.
 */
export const SceneModeToggle = ({ href, isReading = false }: SceneModeToggleProps) => {
  const t = useTranslations('Scene');

  return (
    <Link
      aria-label={t(isReading ? 'showRoom' : 'showReading')}
      className={cx(toggleClass, isReading ? pageToggleClass : sceneGlassPillClass)}
      data-reading={isReading}
      href={href}
      prefetch={false}
    >
      <span className={modeClass} data-current={!isReading}>
        3D
      </span>
      <span className={modeClass} data-current={isReading}>
        Lo-fi
      </span>
    </Link>
  );
};

const toggleClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: '0',
  height: '10',
  p: '[0.1875rem]',
  fontSize: 'sm',
  fontWeight: 'semibold',
  pointerEvents: 'auto',
  // 보이는 알약보다 위아래로 조금 넓게 눌립니다.
  position: 'relative',
  _after: { content: '""', position: 'absolute', insetInline: '0', insetBlock: '-1' },
  '--mode-text': 'var(--colors-zinc-800)',
  '--mode-current': 'var(--colors-zinc-900)',
  '--mode-thumb': 'var(--colors-white)',
  '&[data-reading="true"]': {
    '--mode-text': 'var(--colors-muted)',
    '--mode-current': 'var(--colors-text)',
    '--mode-thumb': 'var(--colors-surface-muted)',
  },
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[2px]' },
});

const pageToggleClass = css({
  borderRadius: 'full',
  border: '[1px solid var(--colors-border)]',
});

const modeClass = css({
  display: 'grid',
  placeItems: 'center',
  height: 'full',
  px: { base: '3', md: '4' },
  borderRadius: 'full',
  color: '[var(--mode-text)]',
  '&[data-current="true"]': {
    backgroundColor: '[var(--mode-thumb)]',
    color: '[var(--mode-current)]',
  },
});
