import { css } from 'styled-system/css';

/** 걷지 않고 쓰는 사람에게 주는 버튼과 링크의 줄입니다. 아래 가운데 버튼 바로 위에 놓입니다. */
export const sceneTabRowClass = css({
  position: 'absolute',
  insetInline: '4',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)) + 4rem)]',
  display: 'flex',
  justifyContent: 'center',
  pointerEvents: 'none',
  // 터치로 쓰는 기기에서는 아래 가운데 버튼이 조이스틱 위로 올라가므로 함께 올립니다.
  '@media (any-pointer: coarse) and (orientation: portrait)': {
    bottom:
      '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)) + var(--spacing-28) + 4rem)]',
  },
});

/** 평소에는 안 보이다가 Tab으로 초점이 왔을 때만 보이는 버튼과 링크입니다. */
export const sceneTabItemClass = css({
  '&:not(:focus-visible)': { srOnly: true },
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '12',
  px: '5',
  borderRadius: 'full',
  backgroundColor: '[rgb(38 38 43 / 0.94)]',
  color: 'white',
  fontWeight: 'semibold',
  pointerEvents: 'auto',
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
});
