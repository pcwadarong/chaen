import robots from '@/app/robots';

import { publicHtmlHeaders } from '../html-cache';

/** 규칙은 운영 파일을 그대로 쓰고, Next가 하던 글자 변환만 합니다. */
export const loader = () => {
  const { host, rules, sitemap } = robots();
  const lines = [rules]
    .flat()
    .flatMap(rule => [
      ...[rule.userAgent ?? '*'].flat().map(agent => `User-Agent: ${agent}`),
      ...[rule.allow ?? []].flat().map(path => `Allow: ${path}`),
      ...[rule.disallow ?? []].flat().map(path => `Disallow: ${path}`),
      '',
    ]);

  return new Response(`${[...lines, `Host: ${host}`, `Sitemap: ${sitemap}`].join('\n')}\n`, {
    headers: { ...publicHtmlHeaders(), 'Content-Type': 'text/plain' },
  });
};
