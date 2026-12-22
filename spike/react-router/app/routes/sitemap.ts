import sitemap from '@/app/sitemap';

import { publicHtmlHeaders } from '../html-cache';

const escapeXml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** 목록은 운영 파일을 그대로 쓰고, Next가 하던 XML 변환만 합니다. 이 사이트가 쓰는 항목만 옮깁니다. */
export const loader = async () => {
  const urls = (await sitemap()).flatMap(item => [
    '<url>',
    `<loc>${escapeXml(item.url)}</loc>`,
    ...Object.entries(item.alternates?.languages ?? {}).map(
      ([language, href]) =>
        `<xhtml:link rel="alternate" hreflang="${language}" href="${escapeXml(String(href))}" />`,
    ),
    item.lastModified && `<lastmod>${new Date(item.lastModified).toISOString()}</lastmod>`,
    item.changeFrequency && `<changefreq>${item.changeFrequency}</changefreq>`,
    item.priority !== undefined && `<priority>${item.priority}</priority>`,
    '</url>',
  ]);
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls.filter(Boolean),
    '</urlset>',
  ];

  return new Response(`${xml.join('\n')}\n`, {
    headers: { ...publicHtmlHeaders(), 'Content-Type': 'application/xml' },
  });
};
