export type Handwriting = 'fr' | 'ja' | 'ko';

/* `Common`은 숫자, 문장부호, 이모지처럼 어느 언어에나 쓰는 글자입니다. */
const SCRIPTS: [Handwriting, RegExp][] = [
  ['ko', /^[\p{Script=Hangul}\p{Script=Common}\p{Script=Inherited}A-Za-z]*$/u],
  // 유럽 여러 언어의 글자입니다. 글꼴에 없는 `ď`, `đ`, `ģ` 같은 글자는 뺍니다.
  ['fr', /^[\p{Script=Common}\p{Script=Inherited}A-Za-zÀ-ÖØ-öø-ĎĐĒ-ĢĤ-ĩī-ıĴ-ķĹ-ŉŌ-žȘ-ț]*$/u],
  [
    'ja',
    /^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}\p{Script=Common}\p{Script=Inherited}A-Za-z]*$/u,
  ],
];

/**
 * 글을 적을 손글씨체를 고릅니다. 한글 손글씨체에는 가나, 한자, 프랑스어 악센트가 없어
 * 그대로 쓰면 한 낱말 안에서 글씨가 섞입니다. 방문자가 고른 언어가 아니라 실제로 쓴 글자로 정합니다.
 *
 * @param text 방문자가 쓴 글
 * @param preferred 이 글씨체로 다 적을 수 있으면 먼저 고릅니다. 쓰는 동안 글씨가 덜 바뀌게 할 때 넘깁니다.
 * @returns 글자가 모두 들어 있는 손글씨체. 한 글씨체로 다 적을 수 없으면 `null`
 */
export const pickHandwriting = (text: string, preferred?: Handwriting): Handwriting | null => {
  const composed = text.normalize('NFC');
  const writable = SCRIPTS.filter(([, script]) => script.test(composed)).map(([name]) => name);

  return writable.find(name => name === preferred) ?? writable[0] ?? null;
};
