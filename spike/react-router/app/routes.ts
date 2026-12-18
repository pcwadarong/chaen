import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  route('robots.txt', 'routes/robots.ts'),
  route('sitemap.xml', 'routes/sitemap.ts'),
  route('_action', 'routes/action.ts'),
  route('files/*', 'routes/files.ts'),
  route('api/auth/*', 'routes/api-auth.ts'),
  route('admin', 'routes/admin-layout.tsx', [
    index('routes/admin-home.tsx'),
    route('login', 'routes/admin-login.tsx'),
  ]),
  route('api/articles', 'routes/api-articles.ts'),
  route('api/og', 'routes/api-og.ts'),
  route('api/attachments/download', 'routes/api-attachment-download.ts'),
  route('api/projects', 'routes/api-projects.ts'),
  route('api/pdf/options/:kind', 'routes/api-pdf-options.ts'),
  route('api/pdf/file/:assetKey', 'routes/api-pdf-file.ts'),
  route('api/article-popular-tags', 'routes/api-popular-tags.ts'),
  route('api/tags', 'routes/api-tags.ts'),
  route(':locale', 'routes/locale-layout.tsx', [
    index('routes/home.tsx'),
    route('articles', 'routes/articles.tsx'),
    route('articles/tag/:tag', 'routes/article-tag.tsx'),
    route('articles/:id', 'routes/article-detail.tsx'),
    route('project', 'routes/projects.tsx'),
    route('project/:id', 'routes/project-detail.tsx'),
    route('resume', 'routes/resume.tsx'),
    route('guest', 'routes/guest.tsx'),
  ]),
] satisfies RouteConfig;
