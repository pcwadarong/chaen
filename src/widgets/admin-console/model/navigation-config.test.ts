/* @vitest-environment node */

import { resolveAdminSection } from '@/widgets/admin-console/model/navigation-config';

describe('resolveAdminSection', () => {
  it.each([
    ['/admin', 'dashboard'],
    ['/admin/content', 'content'],
    ['/admin/articles/1/edit', 'content'],
    ['/admin/projects/new', 'content'],
    ['/admin/gallery', 'gallery'],
    ['/admin/resume/edit', 'resume'],
    ['/admin/drafts', 'drafts'],
    ['/admin/contents', 'dashboard'],
  ])('주소가 %s일 때, 켜지는 사이드바 항목은 %s이어야 한다', (pathname, section) => {
    expect(resolveAdminSection(pathname)).toBe(section);
  });
});
