import type { StyleRule } from './split-stylesheet';

const ENTITIES: Record<string, string> = {
  '&#x27;': "'",
  '&amp;': '&',
  '&gt;': '>',
  '&lt;': '<',
  '&quot;': '"',
};

/** 서버가 그린 화면에 있는 클래스입니다. */
const findClasses = (html: string) =>
  new Set(
    [...html.matchAll(/\sclass="([^"]*)"/g)].flatMap(([, names]) =>
      names.replace(/&(?:#x27|amp|gt|lt|quot);/g, entity => ENTITIES[entity]).split(/\s+/),
    ),
  );

/**
 * 이 화면을 처음 그리는 데 필요한 규칙만 원래 순서대로 모읍니다.
 * 글꼴은 HTML이 미리 받는 파일의 것만, 움직임은 고른 규칙이 쓰는 것만 넣습니다.
 *
 * @param rules 빌드할 때 나눈 전체 스타일시트입니다.
 * @param html 서버가 그린 화면입니다.
 */
export const pickStyles = (rules: readonly StyleRule[], html: string) => {
  const classes = findClasses(html);
  const isNeeded = ({ font, keyframes, needs }: StyleRule) =>
    font !== undefined
      ? html.includes(`href="${font}"`)
      : keyframes === undefined &&
        (!needs || needs.some(names => names.every(name => classes.has(name))));
  const picked = new Set(rules.filter(isNeeded));
  const text = [...picked].map(({ css }) => css).join('');
  let css = '';
  let open: string[] = [];
  for (const rule of rules) {
    if (!picked.has(rule) && !(rule.keyframes && text.includes(rule.keyframes))) continue;
    // 같은 `@layer`나 `@media` 안의 규칙이 이어지면 다시 감싸지 않습니다.
    const shared = rule.wrap.findIndex((name, depth) => name !== open[depth]);
    const keep = shared === -1 ? rule.wrap.length : shared;
    css +=
      '}'.repeat(open.length - keep) +
      rule.wrap
        .slice(keep)
        .map(name => `${name}{`)
        .join('');
    css += rule.css;
    open = rule.wrap;
  }

  return css + '}'.repeat(open.length);
};

/**
 * 마을을 직접 열 때 첫 화면을 그린 뒤 WebGL2 지원 여부를 한 번만 확인합니다.
 * Vite의 동적 import와 같은 모드로 파일만 받습니다. 실행과 모델 요청은 장면이 담당합니다.
 */
const preloadVillage = (html: string, modules: readonly string[]) => {
  const urls = modules.filter(url => !html.includes(`href="${url}"`));
  if (!urls.length) return '';
  return `<script>
    requestAnimationFrame(() => setTimeout(() => {
      if ('__chaenLeaving' in window || !document.querySelector('link[data-late]')) return;
      try {
        window.__chaenWebgl2 = !!document.createElement('canvas').getContext('webgl2');
      } catch { window.__chaenWebgl2 = false; }
      if (!window.__chaenWebgl2) return;
      for (const href of ${JSON.stringify(urls).replaceAll('<', '\\u003c')}) {
        const link = document.createElement('link');
        link.rel = 'modulepreload';
        link.crossOrigin = 'anonymous';
        link.fetchPriority = 'low';
        link.href = href;
        document.head.appendChild(link);
      }
    }, 0));
    document.currentScript.remove();
  </script>`;
};

/**
 * 첫 화면의 스타일은 HTML에 넣고, 전체 스타일시트는 그리기를 막지 않게 받습니다.
 *
 * 인쇄용이라고 적은 스타일시트는 첫 그리기를 막지 않습니다. 다 오면 화면용으로 바꾸는데, `media` 속성을 고치면
 * Safari가 파일을 다시 받아서 받은 시트를 고칩니다. 원본이 뒤에 오므로 겹치는 규칙의 순서는 그대로입니다.
 * `data-late`는 화면을 이어받는 쪽(`entry.client.tsx`)이 봅니다. 못 받아도 지워서 멈추지 않게 합니다.
 */
export const inlineFirstPaint = (
  html: string,
  href: string,
  rules: readonly StyleRule[],
  modules: readonly string[] = [],
) => {
  const link = `<link rel="stylesheet" href="${href}"/>`;
  if (!html.includes(link)) return html;

  return html.replace(
    link,
    () =>
      `<style>${pickStyles(rules, html)}</style>` +
      `<link rel="stylesheet" href="${href}" media="print" fetchpriority="high" data-late=""` +
      ` onload="this.sheet.media.mediaText='all';this.removeAttribute('data-late')"` +
      ` onerror="this.removeAttribute('data-late')"/>` +
      preloadVillage(html, modules) +
      `<noscript>${link}</noscript>`,
  );
};
