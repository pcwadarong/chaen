import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  route('_action', 'routes/action.ts'),
  route('api/articles', 'routes/api-articles.ts'),
  route('api/og', 'routes/api-og.ts'),
  route('api/attachments/download', 'routes/api-attachment-download.ts'),
  route('api/article-popular-tags', 'routes/api-popular-tags.ts'),
  route(':locale', 'routes/locale-layout.tsx', [
    index('routes/home.tsx'),
    route('articles', 'routes/articles.tsx'),
    route('articles/tag/:tag', 'routes/article-tag.tsx'),
    route('articles/:id', 'routes/article-detail.tsx'),
  ]),
] satisfies RouteConfig;
