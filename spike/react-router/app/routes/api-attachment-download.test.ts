// @vitest-environment node

import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

import { routeArgs } from '../test/route-args';

import { loader } from './api-attachment-download';

vi.mock('server-only', () => ({}));

describe('api/attachments/download route', () => {
  afterEach(() => {
    clearTestFilesBuckets();
  });

  it('path 또는 fileName이 없으면 GET은 400을 반환해야 한다', async () => {
    const response = await loader(
      routeArgs(new Request('https://chaen.dev/api/attachments/download')),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Invalid attachment download request',
    });
  });

  it.each(['article', 'resume'])(
    'bucket이 %s이고 공개 버킷에 파일이 있으면 GET은 요청한 이름으로 저장되게 파일을 보내야 한다',
    async bucket => {
      setTestFilesBuckets({ public: { [`${bucket}/attachments/demo.pdf`]: 'pdf' } });

      const response = await loader(
        routeArgs(
          new Request(
            `https://chaen.dev/api/attachments/download?bucket=${bucket}&path=attachments%2Fdemo.pdf&fileName=%EC%9D%B4%EB%A0%A5%EC%84%9C.pdf`,
          ),
        ),
      );

      expect(response.status).toBe(200);
      expect(response.headers.get('content-disposition')).toBe(
        "attachment; filename*=UTF-8''%EC%9D%B4%EB%A0%A5%EC%84%9C.pdf",
      );
      expect(await response.text()).toBe('pdf');
    },
  );

  it('resume 본문 첨부는 공개 버킷에 있어서, 비공개 버킷의 같은 경로는 찾지 않아야 한다', async () => {
    setTestFilesBuckets({ private: { 'resume/attachments/demo.pdf': 'pdf' } });

    const response = await loader(
      routeArgs(
        new Request(
          'https://chaen.dev/api/attachments/download?bucket=resume&path=attachments%2Fdemo.pdf&fileName=a.pdf',
        ),
      ),
    );

    expect(response.status).toBe(404);
  });

  it('파일이 없으면 GET은 404를 반환해야 한다', async () => {
    setTestFilesBuckets();

    const response = await loader(
      routeArgs(
        new Request(
          'https://chaen.dev/api/attachments/download?bucket=article&path=attachments%2Fdemo.pdf&fileName=resume.pdf',
        ),
      ),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: 'Not Found',
    });
  });

  it.each([
    {
      bucket: 'article',
      path: 'attachments',
    },
    {
      bucket: 'article',
      path: 'private%2Fsecret.pdf',
    },
    {
      bucket: 'resume',
      path: 'private%2Fsecret.pdf',
    },
  ])(
    '유효하지 않은 attachments 경로가 주어지면 GET은 400을 반환해야 한다',
    async ({ bucket, path }) => {
      const response = await loader(
        routeArgs(
          new Request(
            `https://chaen.dev/api/attachments/download?bucket=${bucket}&path=${path}&fileName=resume.pdf`,
          ),
        ),
      );

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: 'Invalid attachment download request',
      });
    },
  );

  it('bucket 값이 없으면 GET은 400을 반환해야 한다', async () => {
    const response = await loader(
      routeArgs(
        new Request(
          'https://chaen.dev/api/attachments/download?path=attachments%2Fdemo.pdf&fileName=resume.pdf',
        ),
      ),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Invalid attachment download request',
    });
  });
});
