import { index, layout, route, type RouteConfig } from '@react-router/dev/routes';

/**
 * 브라우저 테스트용 연습 화면은 테스트 서버(scripts/e2e-serve.sh)로 빌드할 때만 넣습니다.
 * 배포 빌드에는 이 값이 없어 chaen.work에는 경로 자체가 없습니다.
 */
const testFixtureRoutes =
  process.env.CHAEN_E2E_FIXTURES === '1' ? [route('test/:fixture', 'routes/test-fixture.tsx')] : [];

export default [
  route('robots.txt', 'routes/robots.ts'),
  route('sitemap.xml', 'routes/sitemap.ts'),
  route('_action', 'routes/action.ts'),
  route('files/*', 'routes/files.ts'),
  route('api/auth/*', 'routes/api-auth.ts'),
  route('api/editor/slug-check', 'routes/api-editor-slug-check.ts'),
  route('admin', 'routes/admin-layout.tsx', [
    layout('routes/admin-console-layout.tsx', [
      index('routes/admin-home.tsx'),
      route('content', 'routes/admin-content.tsx'),
      route('resume', 'routes/admin-resume.tsx'),
      route('gallery', 'routes/admin-gallery.tsx'),
      route('access', 'routes/admin-access.tsx'),
    ]),
    route('drafts', 'routes/admin-drafts.ts'),
    route('photo', 'routes/admin-photo.ts'),
    route('analytics', 'routes/admin-analytics.ts'),
    route('login', 'routes/admin-login.tsx'),
    route('articles/new', 'routes/admin-editor.tsx', { id: 'admin-article-new' }),
    route('articles/:id/edit', 'routes/admin-editor.tsx', { id: 'admin-article-edit' }),
    route('projects/new', 'routes/admin-editor.tsx', { id: 'admin-project-new' }),
    route('projects/:id/edit', 'routes/admin-editor.tsx', { id: 'admin-project-edit' }),
    route('resume/edit', 'routes/admin-resume-edit.tsx'),
  ]),
  route('api/articles', 'routes/api-articles.ts'),
  route('api/articles/:articleId/thumbnail', 'routes/api-article-thumbnail.ts'),
  route('api/og', 'routes/api-og.ts'),
  route('api/attachments/download', 'routes/api-attachment-download.ts'),
  route('api/projects', 'routes/api-projects.ts'),
  route('api/reader', 'routes/api-reader.ts'),
  route('api/office/document', 'routes/api-office-document.ts'),
  route('api/pdf/options/:kind', 'routes/api-pdf-options.ts'),
  route('api/pdf/file/:assetKey', 'routes/api-pdf-file.ts'),
  route('api/pdf/file/:assetKey/upload', 'routes/api-pdf-file-upload.ts'),
  route('api/pdf/admin/availability', 'routes/api-pdf-admin-availability.ts'),
  route('api/pdf/availability/:kind', 'routes/api-pdf-availability.ts'),
  route('api/pdf/:kind', 'routes/api-pdf-kind.ts'),
  route('api/pdf/:kind/upload', 'routes/api-pdf-kind-upload.ts'),
  route('api/images', 'routes/api-images.ts'),
  route('api/attachments', 'routes/api-attachments.ts'),
  route('api/videos', 'routes/api-videos.ts'),
  route('api/gallery/images/:artworkId', 'routes/api-gallery-image.ts'),
  route('api/gallery/uploads', 'routes/api-gallery-uploads.ts'),
  route('api/gallery/photo-source', 'routes/api-gallery-photo-source.ts'),
  route('api/article-popular-tags', 'routes/api-popular-tags.ts'),
  route('api/tags', 'routes/api-tags.ts'),
  route(':locale', 'routes/locale-layout.tsx', [
    index('routes/home.tsx'),
    route('character', 'routes/character.tsx'),
    route('articles', 'routes/articles.tsx'),
    route('articles/tag/:tag', 'routes/article-tag.tsx'),
    route('articles/:id', 'routes/article-detail.tsx'),
    route('project', 'routes/projects.tsx'),
    route('project/:id', 'routes/project-detail.tsx'),
    route('resume', 'routes/resume.tsx'),
    route('guest', 'routes/guest.tsx'),
    route('gallery', 'routes/gallery.tsx'),
    route('gallery/invite/:code', 'routes/gallery-invite.ts'),
    route('gallery/:hall', 'routes/gallery-hall.tsx'),
    ...testFixtureRoutes,
  ]),
] satisfies RouteConfig;
