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

/**
 * 패키지의 반응형 utility 중 앱에 같은 선택자가 없는 것만 원래 순서로 모읍니다.
 *
 * @param {{ appCss: string, packageCss: string }} input 앱과 패키지의 Panda CSS입니다.
 * @returns {string[]} 그대로 이어 쓸 수 있는 media 규칙 목록입니다.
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
      const media = context.filter(entry => entry.startsWith('@media'));

      if (media.length === 0 || appSelectors.has(selector)) return [];

      return [`${media.join('{')}{${selector}{${declarations}}${'}'.repeat(media.length)}`];
    });
};
