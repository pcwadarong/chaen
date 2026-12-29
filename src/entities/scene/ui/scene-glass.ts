import { css } from 'styled-system/css';

/**
 * 장면 위에 얹는 유리의 색입니다. 뒤의 장면이 밝으므로 블로그가 어두운 테마여도 밝은 테마의 색을 씁니다.
 * 안에 놓은 공용 부품도 이 색을 따릅니다.
 */
export const sceneGlassThemeClass = css({
  color: 'zinc.800',
  '--colors-surface': 'var(--colors-white)',
  '--colors-surface-muted': 'rgb(39 39 42 / 0.07)',
  '--colors-text': 'var(--colors-zinc-800)',
  '--colors-muted': 'var(--colors-zinc-600)',
  '--colors-border': 'rgb(39 39 42 / 0.14)',
  '--colors-border-strong': 'var(--colors-zinc-500)',
  '--colors-primary': 'var(--colors-blue-600)',
  '--colors-primary-subtle': 'var(--colors-blue-100)',
  '--colors-primary-contrast': 'var(--colors-white)',
  '--colors-focus-ring': 'var(--colors-blue-600)',
  '--colors-error': 'var(--colors-red-700)',
});

/** 토글과 안내처럼 한 줄짜리 유리입니다. 작아서 흐림이 보이지 않고 걷는 내내 떠 있어, 반투명만 씁니다. */
export const sceneGlassPillClass = css({
  borderRadius: 'full',
  border: '[1.5px solid rgb(255 255 255 / 0.6)]',
  backgroundColor: '[rgb(255 255 255 / 0.72)]',
  boxShadow: '[0 0.2rem 0.9rem rgb(39 39 42 / 0.12)]',
});

/** 설정과 입장 코드처럼 글을 담는 유리입니다. 글이 읽히도록 뒤를 흐리고, 느린 기기에서는 흐림 대신 덜 비치게 합니다. */
export const sceneGlassPanelClass = css({
  borderRadius: '[1.75rem]',
  border: '[1.5px solid rgb(255 255 255 / 0.6)]',
  backgroundColor: '[rgb(255 255 255 / 0.8)]',
  boxShadow: '[0 0.4rem 1.8rem rgb(39 39 42 / 0.18)]',
  backdropFilter: '[blur(20px) saturate(1.5)]',
  '[data-scene-quality="low"] &': {
    backdropFilter: '[none]',
    backgroundColor: '[rgb(255 255 255 / 0.94)]',
  },
});

/** 위쪽 딤에 바로 놓는 흰 아이콘 버튼입니다. 열려 있을 때만 옅은 원이 생깁니다. */
export const sceneIconButtonClass = css({
  display: 'grid',
  placeItems: 'center',
  flexShrink: '0',
  width: '11',
  height: '11',
  borderRadius: 'full',
  color: 'white',
  cursor: 'pointer',
  pointerEvents: 'auto',
  filter: '[drop-shadow(0 1px 2px rgb(0 0 0 / 0.45))]',
  transition: '[scale 120ms ease-out, background-color 160ms ease-out]',
  _active: { scale: '[0.94]' },
  '&[aria-expanded="true"]': { backgroundColor: '[rgb(255 255 255 / 0.24)]' },
  '@media (hover: hover)': { _hover: { backgroundColor: '[rgb(255 255 255 / 0.16)]' } },
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
  _motionReduce: { transition: '[none]' },
});
