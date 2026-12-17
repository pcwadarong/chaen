type Alternates = { canonical?: unknown; languages?: Record<string, unknown> };

/** Next의 `alternates` 값을 React Router `meta`의 link 목록으로 바꿉니다. */
export const alternateLinks = ({ canonical, languages = {} }: Alternates) => [
  { href: String(canonical), rel: 'canonical', tagName: 'link' as const },
  ...Object.entries(languages).map(([hrefLang, href]) => ({
    href: String(href),
    hrefLang,
    rel: 'alternate',
    tagName: 'link' as const,
  })),
];
