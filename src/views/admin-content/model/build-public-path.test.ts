/* @vitest-environment node */

import { buildArticlePath, buildProjectPath } from '@/views/admin-content/model/build-public-path';

const now = Date.parse('2026-12-01T00:00:00.000Z');
const content = {
  id: '1',
  publish_at: '2026-11-30T00:00:00.000Z',
  slug: 'hello',
  visibility: 'public' as const,
};

describe('build-public-path', () => {
  it('공개된 콘텐츠일 때, 주소는 한국어 공개 화면이어야 한다', () => {
    expect(buildArticlePath(content, now)).toBe('/ko/articles/hello');
    expect(buildProjectPath(content, now)).toBe('/ko/project/hello');
  });

  it.each([
    ['비공개', { visibility: 'private' as const }],
    ['예약 발행', { publish_at: '2026-12-02T00:00:00.000Z' }],
    ['발행일 없음', { publish_at: null }],
    ['주소 없음', { slug: null }],
  ])('%s 콘텐츠일 때, 열 수 있는 공개 화면이 없으므로 주소는 없어야 한다', (_, patch) => {
    expect(buildArticlePath({ ...content, ...patch }, now)).toBeNull();
  });
});
