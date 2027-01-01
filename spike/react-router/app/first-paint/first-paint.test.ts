// @vitest-environment node
import { inlineFirstPaint, pickStyles } from './first-paint';
import { splitStylesheet } from './split-stylesheet';

const pick = (css: string, html: string) => pickStyles(splitStylesheet(css), html);

describe('pickStyles', () => {
  it('화면에 있는 클래스의 규칙과 클래스 없이 적용되는 규칙만 원래 순서대로 남겨야 한다', () => {
    const css = ':root{--a:1}.used{color:red}.unused{color:blue}body{margin:0}.used{color:green}';

    expect(pick(css, '<p class="used">')).toBe(
      ':root{--a:1}.used{color:red}body{margin:0}.used{color:green}',
    );
  });

  it('화면이 쓰지 않는 레이어가 빠져도, 나중에 온 전체 스타일이 순서를 바꾸지 못하게 모든 레이어를 먼저 적어야 한다', () => {
    const css =
      '@layer reset{a{b:c}}@layer recipes{.card{b:c}}@layer utilities{@layer compositions{.text{b:c}}.x{b:c}}';

    expect(pick(css, '<p class="x">')).toBe(
      '@layer reset,recipes,utilities,utilities.compositions;@layer reset{a{b:c}}@layer utilities{.x{b:c}}',
    );
  });

  it('이스케이프된 Panda 클래스는, HTML에서 따옴표와 부등호가 바뀌어 있어도 찾아야 한다', () => {
    const css = String.raw`.\[\&\[data-on\=\"true\"\]\]\:c_red[data-on=true]{color:red}.\32 xl\:p_\[1\.5rem\]{padding:1.5rem}.\[\&\>p\]\:m_0>p{margin:0}`;

    expect(
      pick(
        css,
        '<p class="[&amp;[data-on=&quot;true&quot;]]:c_red 2xl:p_[1.5rem] [&amp;&gt;p]:m_0">',
      ),
    ).toBe(css);
  });

  it('`:not()`이나 `:has()` 안의 클래스는 화면에 없어도 그 규칙을 남겨야 한다', () => {
    const css = '.a:not(.b):has(.c:not(.d)){color:red}.a.b{color:blue}';

    expect(pick(css, '<p class="a">')).toBe('.a:not(.b):has(.c:not(.d)){color:red}');
  });

  it('쉼표로 묶인 선택자는 하나라도 화면에 있으면 남겨야 한다', () => {
    expect(pick('.a,.b{color:red}', '<p class="b">')).toBe('.a,.b{color:red}');
  });

  it('같은 조건 안에서 이어지는 규칙은 한 번만 감싸고, 조건이 다르면 나눠 감싸야 한다', () => {
    const css =
      '@layer u{.a{b:c}@media (width>=1px){.a{b:d}.z{b:c}.b{b:e}}@media print{.a{b:f}}}.a{b:g}';

    expect(pick(css, '<p class="a b">')).toBe(
      '@layer u;@layer u{.a{b:c}@media (width>=1px){.a{b:d}.b{b:e}}@media print{.a{b:f}}}.a{b:g}',
    );
  });

  it('글꼴은 미리 받는 파일의 것만, 움직임은 고른 규칙이 쓰는 것만 넣어야 한다', () => {
    const css =
      '@font-face{src:url(/fonts/a.woff2)}@font-face{src:url("/fonts/b.woff2")}@keyframes move{to{b:c}}@keyframes stay{to{b:c}}.a{animation:move 1s}';

    expect(pick(css, '<link href="/fonts/a.woff2"/><p class="a">')).toBe(
      '@font-face{src:url(/fonts/a.woff2)}@keyframes move{to{b:c}}.a{animation:move 1s}',
    );
  });
});

describe('inlineFirstPaint', () => {
  const rules = splitStylesheet('.a{content:"$&"}');

  it('첫 화면의 스타일을 넣고, 전체 스타일시트는 그리기를 막지 않되 스크립트가 꺼져 있어도 받게 해야 한다', () => {
    const html = inlineFirstPaint(
      '<head><link rel="stylesheet" href="/assets/root.css"/></head><p class="a">',
      '/assets/root.css',
      rules,
    );

    expect(html).toContain('<head><style>.a{content:"$&"}</style><link');
    expect(html).toMatch(/<link [^>]*href="\/assets\/root\.css" media="print"[^>]*data-late=""/);
    expect(html).toContain(
      '<noscript><link rel="stylesheet" href="/assets/root.css"/></noscript></head>',
    );
  });

  it('첫 화면에서 이미 요청한 공용 모듈은 마을의 조기 요청 목록에서 제외해야 한다', () => {
    const html = inlineFirstPaint(
      '<head><link rel="modulepreload" href="/shared.js"/><link rel="stylesheet" href="/root.css"/></head>',
      '/root.css',
      rules,
      ['/shared.js', '/canvas.js'],
    );

    expect(html.match(/\/shared\.js/g)).toHaveLength(1);
    expect(html).toContain('/canvas.js');
  });

  it('HTML에서 그 스타일시트를 찾지 못하면, 스타일을 잃지 않게 그대로 둬야 한다', () => {
    const html = '<head><link rel="stylesheet" href="/assets/other.css"/></head>';

    expect(inlineFirstPaint(html, '/assets/root.css', rules)).toBe(html);
  });
});
