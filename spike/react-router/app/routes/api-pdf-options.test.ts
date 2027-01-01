import { vi } from 'vitest';

import { getDownloadableDocuments } from '@/features/document-access/api/get-downloadable-documents';

import { routeArgs } from '../test/route-args';

import { loader } from './api-pdf-options';

vi.mock('@/features/document-access/api/get-downloadable-documents', () => ({
  getDownloadableDocuments: vi.fn(),
}));

/** 쿼리를 붙여 받을 문서를 묻습니다. */
const request = (query = '') =>
  loader(routeArgs(new Request(`https://chaen.dev/api/pdf/options${query}`)));

describe('api/pdf/options route', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('받을 문서를 물으면, 다른 사람에게 캐시되지 않는 목록으로 답해야 한다', async () => {
    const documents = [
      {
        files: [{ fileName: 'resume.pdf', href: '/api/pdf/resume', locale: null }],
        kind: 'resume' as const,
      },
    ];
    vi.mocked(getDownloadableDocuments).mockResolvedValue(documents);

    const response = await request('?source=resume-page');

    expect(getDownloadableDocuments).toHaveBeenCalledWith('resume-page');
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual(documents);
  });

  it('받을 문서가 없으면, 이유를 알리지 않고 빈 목록으로 답해야 한다', async () => {
    vi.mocked(getDownloadableDocuments).mockResolvedValue([]);

    const response = await request();

    expect(getDownloadableDocuments).toHaveBeenCalledWith(null);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it('지원하지 않는 source면, 400을 반환해야 한다', async () => {
    const response = await request('?source=invalid-source');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Invalid PDF download source' });
  });
});
