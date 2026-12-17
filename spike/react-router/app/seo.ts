import type { Metadata } from 'next';
import type { MetaDescriptor } from 'react-router';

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
 * 운영 화면의 `generateMetadata` 결과를 React Router `meta` 목록으로 바꿉니다.
 * 이 사이트가 실제로 쓰는 항목만 옮깁니다. 빠진 항목은 `bench/head.mjs`에서 드러납니다.
 */
export const toMeta = (metadata: Metadata = {}): MetaDescriptor[] => {
  const { alternates, description, openGraph, pagination, robots, title, twitter } = metadata;
  const graph = openGraph as Record<string, unknown> | null | undefined;
  const card = twitter as Record<string, unknown> | null | undefined;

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
    ...(graph
      ? [
          { content: String(graph.title), property: 'og:title' },
          { content: String(graph.description), property: 'og:description' },
          { content: String(graph.url), property: 'og:url' },
          { content: String(firstImage(graph.images)), property: 'og:image' },
          { content: String(graph.type), property: 'og:type' },
        ]
      : []),
    ...(card
      ? [
          { content: String(card.card), name: 'twitter:card' },
          { content: String(card.title), name: 'twitter:title' },
          { content: String(card.description), name: 'twitter:description' },
          { content: String(firstImage(card.images)), name: 'twitter:image' },
        ]
      : []),
  ]);
};
