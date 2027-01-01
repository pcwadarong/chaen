// @vitest-environment node

// @ts-expect-error 빌드 스크립트가 그대로 실행하는 JS라 타입 선언이 없습니다.
import { collectMissingMediaRules } from '@/../scripts/lib/collect-missing-media-rules.mjs';

const media = (selector: string) =>
  `@media screen and (min-width: 48rem) { ${selector} { display: grid; } }`;
const utilities = (css: string) => `@layer reset, utilities;\n@layer utilities { ${css} }`;

describe('collectMissingMediaRules', () => {
  it('앱에 없는 반응형 클래스가 패키지에 있으면 media 문맥과 함께 다시 싣는다', () => {
    const rules = collectMissingMediaRules({
      appCss: utilities('.d_flex { display: flex; }'),
      packageCss: utilities(`.d_flex { display: flex; } ${media('.md\\:d_grid')}`),
    });

    expect(rules).toEqual(['@media screen and (min-width: 48rem){.md\\:d_grid{display: grid;}}']);
  });

  it('앱에 없는 부모 폭 기준 클래스가 패키지에 있으면 container 문맥과 함께 다시 싣는다', () => {
    const rules = collectMissingMediaRules({
      appCss: utilities('.d_none { display: none; }'),
      packageCss: utilities(
        '.d_none { display: none; } @container (min-width: 32rem) { .wide\\:d_grid { display: grid; } }',
      ),
    });

    expect(rules).toEqual(['@container (min-width: 32rem){.wide\\:d_grid{display: grid;}}']);
  });

  it('앱의 기본 클래스가 본문 간격을 덮지 않도록, 자식을 고르는 패키지 규칙을 다시 싣고 기본 클래스는 뺀다', () => {
    const rules = collectMissingMediaRules({
      appCss: utilities('.m_0 { margin: 0; }'),
      packageCss: utilities(
        '.m_0 { margin: 0; } .mt_1\\.5 { margin-top: 6px; } .body > * + * { margin-top: 20px; }',
      ),
    });

    expect(rules).toEqual(['.body > * + *{margin-top: 20px;}']);
  });

  it('앱에도 있는 반응형 클래스는 앱의 순서를 바꾸지 않도록 빼고 싣는다', () => {
    const css = utilities(media('.md\\:d_grid'));

    expect(collectMissingMediaRules({ appCss: css, packageCss: css })).toEqual([]);
  });

  it('reset이나 token 층의 media 규칙은 다시 싣지 않는다', () => {
    const rules = collectMissingMediaRules({
      appCss: utilities(''),
      packageCss: `@layer tokens { ${media(':root')} }`,
    });

    expect(rules).toEqual([]);
  });
});
