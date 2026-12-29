import { vi } from 'vitest';

import { readPdfFileResponse } from '@/entities/pdf-file/api/read-pdf-file';

import { routeArgs } from '../test/route-args';

import { loader } from './api-pdf-kind';

vi.mock('@/entities/pdf-file/api/read-pdf-file', () => ({
  readPdfFileResponse: vi.fn(),
}));

describe('api/pdf route', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('지원하는 PDF 종류면 파일을 내려보낸다', async () => {
    vi.mocked(readPdfFileResponse).mockResolvedValue(new Response('pdf'));

    const response = await loader(
      routeArgs(new Request('https://chaen.dev/api/pdf/resume'), {
        params: {
          kind: 'resume',
        },
      }),
    );

    expect(readPdfFileResponse).toHaveBeenCalledWith({ kind: 'resume' });
    expect(response.status).toBe(200);
  });

  it('지원하지 않는 PDF 종류면 404를 반환한다', async () => {
    const response = await loader(
      routeArgs(new Request('https://chaen.dev/api/pdf/unknown'), {
        params: {
          kind: 'unknown',
        },
      }),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: 'Not Found',
    });
  });

  it('파일이 없으면 404를 반환한다', async () => {
    vi.mocked(readPdfFileResponse).mockResolvedValue(null);

    const response = await loader(
      routeArgs(new Request('https://chaen.dev/api/pdf/portfolio'), {
        params: {
          kind: 'portfolio',
        },
      }),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: 'Not Found',
    });
  });
});
