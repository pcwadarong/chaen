import autoprefixer from 'autoprefixer';

/**
 * Panda는 `backdrop-filter` 뒤에 `-webkit-` 속성을 한 번 더 씁니다. 압축기(Lightning CSS)는 이 순서에서
 * 뒤의 것만 남겨 Chrome과 Firefox에서 흐림이 사라집니다. 표준 속성만 넘기면 압축기가 둘 다 씁니다.
 */
const keepBackdropFilter = {
  postcssPlugin: 'keep-backdrop-filter',
  Declaration: {
    '-webkit-backdrop-filter': declaration => {
      const hasStandard = declaration.parent?.some(
        node => node.type === 'decl' && node.prop === 'backdrop-filter',
      );
      if (hasStandard) declaration.remove();
    },
  },
};

// 앱 스타일은 저장소 루트의 Panda가 만든 styled-system/styles.css를 그대로 씁니다.
const config = { plugins: [keepBackdropFilter, autoprefixer()] };

export default config;
