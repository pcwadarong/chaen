import { publicHtmlHeaders } from '../html-cache';
import { getSitemapEntries } from '../sitemap-entries.server';

const escapeXml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** 공개 화면의 주소 목록을 sitemap.xml로 보냅니다. */
export const loader = async () => {
  const urls = (await getSitemapEntries()).flatMap(item => [
    '<url>',
    `<loc>${escapeXml(item.url)}</loc>`,
    ...Object.entries(item.alternates?.languages ?? {}).map(
      ([language, href]) =>
        `<xhtml:link rel="alternate" hreflang="${language}" href="${escapeXml(href)}" />`,
    ),
    item.lastModified && `<lastmod>${item.lastModified.toISOString()}</lastmod>`,
    `<changefreq>${item.changeFrequency}</changefreq>`,
    `<priority>${item.priority}</priority>`,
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
