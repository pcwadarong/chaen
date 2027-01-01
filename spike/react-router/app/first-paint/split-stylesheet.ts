import postcss, { type AtRule, type ChildNode, type Container } from 'postcss';

/** 전체 스타일시트를 규칙 하나씩 나눈 것입니다. 순서는 원본 그대로입니다. */
export type StyleRule = {
  css: string;
  /** 바깥에서 감싼 `@layer`, `@media` 등입니다. */
  wrap: string[];
  /** 선택자마다 화면에 있어야 할 클래스입니다. 빈 배열이면 클래스 없이 적용되는 규칙입니다. */
  needs?: string[][];
  /** `@keyframes`의 이름입니다. */
  keyframes?: string;
  /** `@font-face`가 받는 파일입니다. */
  font?: string;
};

const CLASS = /\.((?:\\[0-9a-f]{1,6}\s?|\\.|[\w-]|[^\x00-\x7f])+)/gi; // eslint-disable-line no-control-regex
const ESCAPE = /\\(?:([0-9a-f]{1,6})\s?|(.))/gi;
/** 괄호가 한 번 더 들어간 것까지 지웁니다. `:not(:has(.a))`처럼 쓴 곳이 있습니다. */
const PSEUDO_ARGUMENT = /(?<!\\)\((?:\\.|[^()\\]|\((?:\\.|[^()\\])*\))*\)/g;

/**
 * 선택자가 맞으려면 반드시 있어야 하는 클래스를 찾습니다. `:not()`, `:has()` 안의 클래스는 없어도 맞을 수 있어 세지 않습니다.
 * 덜 세면 안 쓰는 규칙이 조금 더 들어갈 뿐이지만, 더 세면 필요한 규칙이 빠집니다.
 */
const findNeeds = (selector: string) =>
  [...selector.replace(PSEUDO_ARGUMENT, '').matchAll(CLASS)].map(([, name]) =>
    name.replace(ESCAPE, (_, code?: string, character?: string) =>
      code ? String.fromCodePoint(parseInt(code, 16)) : (character ?? ''),
    ),
  );

/**
 * 레이어의 순서를 한 줄로 적습니다. 레이어끼리는 처음 나온 순서로 이깁니다. 첫 화면이 쓰지 않아 빠진 레이어가
 * 전체 스타일시트에서 뒤늦게 나오면, 맨 뒤에 놓여 다른 레이어를 모두 덮습니다.
 */
const listLayers = (root: Container) => {
  const names = new Set<string>();
  const visit = (nodes: ChildNode[] | undefined, parent: string) => {
    for (const node of nodes ?? []) {
      if (node.type !== 'atrule') continue;
      const layers =
        node.name === 'layer' ? node.params.split(',').map(name => parent + name.trim()) : [];
      for (const name of layers) names.add(name);
      visit(node.nodes, layers.length ? `${layers[0]}.` : parent);
    }
  };
  visit(root.nodes, '');

  return [...names];
};

/**
 * 압축된 스타일시트를 규칙으로 나눕니다. Worker에서 CSS를 해석하지 않도록 빌드할 때 한 번만 합니다.
 *
 * @param css 배포할 전체 스타일시트입니다.
 */
export const splitStylesheet = (css: string) => {
  const rules: StyleRule[] = [];
  const visit = (node: ChildNode, wrap: string[]) => {
    if (node.type === 'rule') {
      rules.push({ css: node.toString(), needs: node.selectors.map(findNeeds), wrap });
    } else if (node.type === 'atrule') {
      const { name, nodes, params } = node as AtRule;
      if (name.endsWith('keyframes')) rules.push({ css: node.toString(), keyframes: params, wrap });
      else if (name === 'font-face') {
        rules.push({
          css: node.toString(),
          font: /url\(["']?([^"')]+)/.exec(node.toString())?.[1] ?? '',
          wrap,
        });
      } else if (nodes && name !== 'property') {
        // `@layer reset, base;`처럼 본문이 없는 것은 순서를 정하므로 아래에서 그대로 남깁니다.
        for (const child of nodes) visit(child, [...wrap, `@${name} ${params}`.trim()]);
      } else rules.push({ css: `${node.toString()}${nodes ? '' : ';'}`, wrap });
    }
  };
  const root: Container = postcss.parse(css);
  const layers = listLayers(root);
  if (layers.length) rules.push({ css: `@layer ${layers.join(',')};`, wrap: [] });
  for (const node of root.nodes ?? []) visit(node, []);

  return rules;
};
