// @vitest-environment node

import { AdminAuthorizationError, requireAdmin } from '@/shared/lib/auth/require-admin';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

import { routeArgs } from '../test/route-args';

import { action } from './api-gallery-uploads';

vi.mock('server-only', () => ({}));
vi.mock('@/shared/lib/http/run-after-response', () => ({ runAfterResponse: vi.fn() }));
vi.mock('@/shared/lib/auth/require-admin', () => ({
  AdminAuthorizationError: class AdminAuthorizationError extends Error {},
  requireAdmin: vi.fn(),
}));

const ARTWORK_ID = '0d6c3a4e-8f43-4b8a-9c1e-2f5a7b9d1e33';
const PHOTO_PATH = `${ARTWORK_ID}-photo.jpg`;

/**
 * 업로드 요청을 만듭니다. 기본은 JPEG 한 장입니다.
 */
const upload = (fields: { kind: string; path: string }, file?: File) => {
  const body = new FormData();
  body.set('kind', fields.kind);
  body.set('path', fields.path);
  body.set('file', file ?? new File(['jpg'], 'image.jpg', { type: 'image/jpeg' }));

  return action(
    routeArgs(
      new Request('http://localhost/api/gallery/uploads', {
        body,
        headers: { Origin: 'http://localhost' },
        method: 'POST',
      }),
    ),
  );
};

describe('api/gallery/uploads', () => {
  beforeEach(() => {
    vi.mocked(requireAdmin).mockResolvedValue(undefined as never);
  });
  afterEach(() => {
    clearTestFilesBuckets();
    vi.clearAllMocks();
  });

  it('작품 이미지는 비공개 버킷에만 저장해야 한다', async () => {
    const { filesPrivate, filesPublic } = setTestFilesBuckets();
    const response = await upload({ kind: 'artwork', path: `artworks/${ARTWORK_ID}/full` });

    expect(response.status).toBe(200);
    expect(filesPrivate.read(`gallery/artworks/${ARTWORK_ID}/full`)?.contentType).toBe(
      'image/jpeg',
    );
    expect((await filesPublic.bucket.list({ prefix: '' })).objects).toEqual([]);
  });

  it('사진은 공개 버킷에 저장하고, 같은 이름이 있으면 덮어쓰지 않아야 한다', async () => {
    const { filesPublic } = setTestFilesBuckets();

    expect((await upload({ kind: 'photo', path: PHOTO_PATH })).status).toBe(200);
    expect(filesPublic.read(`photo/${PHOTO_PATH}`)).toBeDefined();
    expect((await upload({ kind: 'photo', path: PHOTO_PATH })).status).toBe(409);
  });

  it.each([
    ['사진 이름을 작품으로', { kind: 'artwork', path: PHOTO_PATH }],
    ['작품 경로를 사진으로', { kind: 'photo', path: `artworks/${ARTWORK_ID}/full` }],
    ['상태 파일 자리로', { kind: 'artwork', path: 'state/000000000000001-x.json' }],
    ['모르는 종류로', { kind: 'resume', path: PHOTO_PATH }],
  ])('%s 올리면, 400이고 아무것도 저장하지 않아야 한다', async (_label, fields) => {
    const { filesPrivate, filesPublic } = setTestFilesBuckets();

    expect((await upload(fields)).status).toBe(400);
    expect((await filesPublic.bucket.list({ prefix: '' })).objects).toEqual([]);
    expect((await filesPrivate.bucket.list({ prefix: '' })).objects).toEqual([]);
  });

  it('JPEG가 아니면, 400이어야 한다', async () => {
    setTestFilesBuckets();
    const png = new File(['png'], 'a.png', { type: 'image/png' });

    expect((await upload({ kind: 'photo', path: PHOTO_PATH }, png)).status).toBe(400);
  });

  it('관리자가 아니면, 403이고 저장하지 않아야 한다', async () => {
    const { filesPublic } = setTestFilesBuckets();
    vi.mocked(requireAdmin).mockRejectedValue(new AdminAuthorizationError());

    expect((await upload({ kind: 'photo', path: PHOTO_PATH })).status).toBe(403);
    expect(filesPublic.read(`photo/${PHOTO_PATH}`)).toBeUndefined();
  });
});

it('다른 사이트에서 파일을 올리면, 관리자 브라우저여도 403이고 아무것도 저장하지 않아야 한다', async () => {
  const request = new Request('http://localhost/api/gallery/uploads', {
    body: new FormData(),
    headers: { Origin: 'https://evil.example' },
    method: 'POST',
  });

  expect((await action(routeArgs(request))).status).toBe(403);
});
