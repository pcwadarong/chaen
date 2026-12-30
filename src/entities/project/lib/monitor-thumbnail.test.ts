// @vitest-environment node
import { expect, it } from 'vitest';

import { monitorThumbnailUrl } from '@/entities/project/lib/monitor-thumbnail';
import { buildPublicFileUrl } from '@/shared/lib/storage/public-file-url';

it.each([
  [buildPublicFileUrl('project', 'thumbnails/chaen.webp'), '/files/project/thumbnails/chaen.webp'],
  ['/files/project/thumbnails/old.gif', '/files/project/thumbnails/old.gif'],
  [' /thumbnail.png ', '/thumbnail.png'],
  [
    buildPublicFileUrl('project', 'thumbnails/가 나.png'),
    '/files/project/thumbnails/%EA%B0%80%20%EB%82%98.png',
  ],
])('프로젝트 썸네일 %s은 캔버스가 읽을 수 있는 같은 출처의 주소로 열려야 한다', (url, expected) => {
  expect(monitorThumbnailUrl(url)).toBe(expected);
});

it.each([
  null,
  ' ',
  '//example.com/a.jpg',
  'https://user@example.com/a.jpg',
  'javascript:alert(1)',
  buildPublicFileUrl('article', 'thumbnails/file.webp'),
  buildPublicFileUrl('project', 'thumbnails/a/b.jpg'),
  '/api/other.jpg',
  '/thumbnail.svg',
])('프로젝트 썸네일이 없거나 허용 범위 밖이면 주소를 반환하지 않아야 한다 (%s)', url => {
  expect(monitorThumbnailUrl(url)).toBeNull();
});

it('직접 입력한 HTTPS 썸네일은 파일 서버 경유 없이 원래 주소로 요청해야 한다', () => {
  const url = 'https://images.example.org/cover?size=small';
  expect(monitorThumbnailUrl(url)).toBe(url);
});
