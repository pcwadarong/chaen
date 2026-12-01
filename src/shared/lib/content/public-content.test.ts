/* @vitest-environment node */

import { isPubliclyVisible } from '@/shared/lib/content/public-content';

const now = Date.parse('2026-12-01T00:00:00.000Z');

describe('isPubliclyVisible', () => {
  it.each([
    ['공개되고 게시 시점이 지난', 'public', '2026-11-30T00:00:00.000Z', true],
    ['게시 시점이 지금인', 'public', '2026-12-01T00:00:00.000Z', true],
    ['예약된', 'public', '2026-12-02T00:00:00.000Z', false],
    ['게시 시점이 없는', 'public', null, false],
    ['비공개인', 'private', '2026-11-30T00:00:00.000Z', false],
    ['공개 범위가 없는', null, '2026-11-30T00:00:00.000Z', false],
  ])(
    '%s 콘텐츠일 때, 방문자가 볼 수 있는지는 공개 목록과 같아야 한다',
    (_, visibility, publish_at, expected) => {
      expect(isPubliclyVisible({ publish_at, visibility }, now)).toBe(expected);
    },
  );
});
