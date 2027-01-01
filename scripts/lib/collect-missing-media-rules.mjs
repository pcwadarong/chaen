/**
 * CSS를 at-rule 문맥과 선택자, 선언으로 나눕니다. Panda가 만든 CSS처럼 문자열 안에 중괄호가 없는 입력만 다룹니다.
 *
 * @param {string} css 나눌 CSS입니다.
 * @returns {{ context: string[], declarations: string, selector: string }[]} 나온 순서대로의 규칙입니다.
 */
const parseRules = css => {
  const rules = [];
  const stack = [];
  let buffer = '';

  for (const char of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (char === '{') {
      stack.push(buffer.slice(buffer.lastIndexOf(';') + 1).trim());
      buffer = '';
    } else if (char === '}') {
      const selector = stack.pop() ?? '';
      const declarations = buffer.trim();

      if (declarations && !selector.startsWith('@')) {
        rules.push({
          context: stack.filter(entry => entry.startsWith('@')),
          declarations,
          selector,
        });
      }
      buffer = '';
    } else {
      buffer += char;
    }
  }

  return rules;
};

const isUtilityRule = ({ context }) => context.some(entry => entry === '@layer utilities');

/** `.m_0`처럼 클래스 하나로만 된 선택자입니다. `\\:`처럼 이스케이프한 글자는 이름의 일부입니다. */
const isPlainClass = selector => /^\.(?:\\.|[\w-])+$/.test(selector);

/**
 * 패키지의 utility 중 기본 클래스를 덮어야 하는데 앱에 같은 선택자가 없는 것만 원래 순서로 모읍니다.
 *
 * 화면 폭(`@media`)이나 부모 폭(`@container`) 조건이 붙은 규칙과, `.본문 > * + *`처럼 다른 요소나 상태를
 * 함께 보는 규칙입니다. Panda는 이런 규칙을 기본 클래스 뒤에 두지만, 앱의 기본 클래스가 나중에 실리면 덮입니다.
 *
 * @param {{ appCss: string, packageCss: string }} input 앱과 패키지의 Panda CSS입니다.
 * @returns {string[]} 그대로 이어 쓸 수 있는 규칙 목록입니다.
 */
export const collectMissingMediaRules = ({ appCss, packageCss }) => {
  const appSelectors = new Set(
    parseRules(appCss)
      .filter(isUtilityRule)
      .map(({ selector }) => selector),
  );

  return parseRules(packageCss)
    .filter(isUtilityRule)
    .flatMap(({ context, declarations, selector }) => {
      const conditions = context.filter(entry => /^@(media|container)/.test(entry));

      if (appSelectors.has(selector)) return [];
      if (conditions.length === 0 && isPlainClass(selector)) return [];

      const rule = `${selector}{${declarations}}`;

      return [conditions.reduceRight((inner, condition) => `${condition}{${inner}}`, rule)];
    });
};
