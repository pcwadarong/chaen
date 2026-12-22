/* @vitest-environment node */

import { listPhotoFiles } from '@/entities/hero-photo/api/list-photo-files';
import { PUBLIC_FILES_BASE_URL } from '@/shared/lib/storage/public-file-url';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

vi.mock('server-only', () => ({}));

const photo = (uploaded: string, body = 'jpg') => ({
  body,
  contentType: 'image/jpeg',
  uploaded: new Date(uploaded),
});

describe('listPhotoFiles', () => {
  afterEach(() => {
    clearTestFilesBuckets();
  });

  it('사진이 이름과 다른 순서로 올라갔으면, 먼저 올린 사진부터 돌려줘야 한다', async () => {
    setTestFilesBuckets({
      public: {
        'photo/a.jpg': photo('2025-03-03T00:00:00.000Z'),
        'photo/b.jpg': photo('2025-03-01T00:00:00.000Z'),
        'photo/c.jpg': photo('2025-03-02T00:00:00.000Z'),
      },
    });

    const files = await listPhotoFiles();

    expect(files.map(({ fileName }) => fileName)).toEqual(['b.jpg', 'c.jpg', 'a.jpg']);
    expect(files[0]).toEqual({
      createdAt: '2025-03-01T00:00:00.000Z',
      fileName: 'b.jpg',
      filePath: 'b.jpg',
      mimeType: 'image/jpeg',
      publicUrl: `${PUBLIC_FILES_BASE_URL}/photo/b.jpg`,
      size: 3,
    });
  });

  it('목록이 여러 쪽으로 나뉘면, 모든 쪽을 모아 돌려줘야 한다', async () => {
    setTestFilesBuckets(
      {
        public: Object.fromEntries(
          Array.from({ length: 5 }, (_, index) => [
            `photo/${index}.jpg`,
            photo(`2025-03-0${index + 1}T00:00:00.000Z`),
          ]),
        ),
      },
      { pageSize: 2 },
    );

    const files = await listPhotoFiles();

    expect(files.map(({ fileName }) => fileName)).toEqual([
      '0.jpg',
      '1.jpg',
      '2.jpg',
      '3.jpg',
      '4.jpg',
    ]);
  });

  it('다른 버킷의 파일과 하위 폴더의 파일은, 메인 사진에 넣지 않아야 한다', async () => {
    setTestFilesBuckets({
      public: {
        'article/images/x.webp': photo('2025-03-01T00:00:00.000Z'),
        'photo/nested/y.jpg': photo('2025-03-01T00:00:00.000Z'),
        'photo/z.jpg': photo('2025-03-01T00:00:00.000Z'),
      },
    });

    const files = await listPhotoFiles();

    expect(files.map(({ fileName }) => fileName)).toEqual(['z.jpg']);
  });

  it('파일 이름에 공백이나 한글이 있으면, 경로 조각을 인코딩한 공개 주소를 만들어야 한다', async () => {
    setTestFilesBuckets({ public: { 'photo/여름 바다.jpg': photo('2025-03-01T00:00:00.000Z') } });

    const [file] = await listPhotoFiles();

    expect(file?.publicUrl).toBe(
      `${PUBLIC_FILES_BASE_URL}/photo/${encodeURIComponent('여름 바다.jpg')}`,
    );
  });
});
