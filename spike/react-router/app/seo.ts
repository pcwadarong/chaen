import type { MetaDescriptor } from 'react-router';

import type { PageMetadata } from '@/shared/lib/seo/metadata';

const SITE_TITLE = 'chaen';

const link = (rel: string, href: unknown, hrefLang?: string): MetaDescriptor => ({
  href: String(href),
  ...(hrefLang && { hrefLang }),
  rel,
  tagName: 'link',
});

const firstImage = (images: unknown) => [images].flat()[0];

const compact = (tags: (MetaDescriptor | false | '' | null | undefined)[]) =>
  tags.filter((tag): tag is MetaDescriptor => Boolean(tag));

/**
 * 화면의 메타데이터를 React Router `meta` 목록으로 바꿉니다.
 * 이 사이트가 실제로 쓰는 항목만 옮깁니다. 빠진 항목은 `bench/head.mjs`에서 드러납니다.
 */
export const toMeta = (metadata: PageMetadata = {}): MetaDescriptor[] => {
  const { alternates, description, openGraph, pagination, robots, title, twitter } = metadata;

  return compact([
    { title: title ? `${String(title)} | ${SITE_TITLE}` : SITE_TITLE },
    {
      content: description ?? 'Frontend workspace for main, guest, articles, and project pages.',
      name: 'description',
    },
    alternates?.canonical && link('canonical', alternates.canonical),
    ...Object.entries(alternates?.languages ?? {}).map(([language, href]) =>
      link('alternate', href, language),
    ),
    pagination?.previous && link('prev', pagination.previous),
    pagination?.next && link('next', pagination.next),
    robots &&
      typeof robots === 'object' && {
        content: `${robots.index ? 'index' : 'noindex'}, ${robots.follow ? 'follow' : 'nofollow'}`,
        name: 'robots',
      },
    ...(openGraph
      ? [
          { content: String(openGraph.title), property: 'og:title' },
          { content: String(openGraph.description), property: 'og:description' },
          { content: String(openGraph.url), property: 'og:url' },
          { content: String(firstImage(openGraph.images)), property: 'og:image' },
          { content: String(openGraph.type), property: 'og:type' },
        ]
      : []),
    ...(twitter
      ? [
          { content: String(twitter.card), name: 'twitter:card' },
          { content: String(twitter.title), name: 'twitter:title' },
          { content: String(twitter.description), name: 'twitter:description' },
          { content: String(firstImage(twitter.images)), name: 'twitter:image' },
        ]
      : []),
  ]);
};
