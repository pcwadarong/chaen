import { locales } from '@/i18n/routing';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';

import { publicHtmlHeaders } from '../html-cache';

/** 관리자 화면과 로그인 뒤 돌아오는 주소는 언어가 붙은 것까지 검색에서 뺍니다. */
const DISALLOWED_PATHS = [
  '/api/',
  ...['', ...locales.map(locale => `/${locale}`)].flatMap(prefix => [
    `${prefix}/admin`,
    `${prefix}/admin/`,
    `${prefix}/admin/login`,
    `${prefix}/admin/login/`,
    `${prefix}/auth/callback/`,
  ]),
];

/** 검색엔진이 볼 규칙을 robots.txt로 보냅니다. */
export const loader = () => {
  const lines = [
    'User-Agent: *',
    'Allow: /',
    ...DISALLOWED_PATHS.map(path => `Disallow: ${path}`),
    '',
    `Host: ${buildAbsoluteSiteUrl('/')}`,
    `Sitemap: ${buildAbsoluteSiteUrl('/sitemap.xml')}`,
  ];

  return new Response(`${lines.join('\n')}\n`, {
    headers: { ...publicHtmlHeaders(), 'Content-Type': 'text/plain' },
  });
};
