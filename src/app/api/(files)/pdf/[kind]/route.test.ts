import { vi } from 'vitest';

import { GET } from '@/app/api/(files)/pdf/[kind]/route';
import { readPdfFileResponse } from '@/entities/pdf-file/api/read-pdf-file';

vi.mock('@/entities/pdf-file/api/read-pdf-file', () => ({
  readPdfFileResponse: vi.fn(),
}));

describe('api/pdf route', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('지원하는 PDF 종류면 파일을 내려보낸다', async () => {
    vi.mocked(readPdfFileResponse).mockResolvedValue(new Response('pdf'));

    const response = await GET(new Request('https://chaen.dev/api/pdf/resume'), {
      params: Promise.resolve({
        kind: 'resume',
      }),
    });

    expect(readPdfFileResponse).toHaveBeenCalledWith({ kind: 'resume' });
    expect(response.status).toBe(200);
  });

  it('지원하지 않는 PDF 종류면 404를 반환한다', async () => {
    const response = await GET(new Request('https://chaen.dev/api/pdf/unknown'), {
      params: Promise.resolve({
        kind: 'unknown',
      }),
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: 'Not Found',
    });
  });

  it('파일이 없으면 404를 반환한다', async () => {
    vi.mocked(readPdfFileResponse).mockResolvedValue(null);

    const response = await GET(new Request('https://chaen.dev/api/pdf/portfolio'), {
      params: Promise.resolve({
        kind: 'portfolio',
      }),
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: 'Not Found',
    });
  });
});
