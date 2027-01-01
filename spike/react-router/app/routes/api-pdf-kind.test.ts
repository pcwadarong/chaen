import { vi } from 'vitest';

import { readGrantedDocument } from '@/features/document-access/api/read-granted-document';

import { routeArgs } from '../test/route-args';

import { loader } from './api-pdf-kind';

vi.mock('@/features/document-access/api/read-granted-document', () => ({
  readGrantedDocument: vi.fn(),
}));

describe('api/pdf route', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('지원하는 PDF 종류면 파일을 내려보낸다', async () => {
    vi.mocked(readGrantedDocument).mockResolvedValue(new Response('pdf'));

    const response = await loader(
      routeArgs(new Request('https://chaen.dev/api/pdf/resume'), {
        params: {
          kind: 'resume',
        },
      }),
    );

    expect(readGrantedDocument).toHaveBeenCalledWith('resume');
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

  it('권한이나 파일이 없으면, 없는 종류와 같은 404를 반환해야 한다', async () => {
    vi.mocked(readGrantedDocument).mockResolvedValue(null);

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
