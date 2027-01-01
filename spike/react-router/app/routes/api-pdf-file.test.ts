import { vi } from 'vitest';

import { createPdfDownloadLog } from '@/entities/pdf-file/api/create-pdf-download-log';
import { readGrantedDefaultDocument } from '@/features/document-access/api/read-granted-document';

import { routeArgs } from '../test/route-args';

import { loader } from './api-pdf-file';

vi.mock('@/entities/pdf-file/api/create-pdf-download-log', () => ({
  createPdfDownloadLog: vi.fn(),
}));

vi.mock('@/features/document-access/api/read-granted-document', () => ({
  readGrantedDefaultDocument: vi.fn(),
}));

describe('api/pdf/file/[assetKey] route', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('지원하는 자산 키면 파일을 내려보낸다', async () => {
    vi.mocked(readGrantedDefaultDocument).mockResolvedValue(new Response('pdf'));

    const response = await loader(
      routeArgs(new Request('https://chaen.dev/api/pdf/file/resume-ko'), {
        params: {
          assetKey: 'resume-ko',
        },
      }),
    );

    expect(readGrantedDefaultDocument).toHaveBeenCalledWith('resume-ko');
    expect(response.status).toBe(200);
    expect(createPdfDownloadLog).not.toHaveBeenCalled();
  });

  it('지원하지 않는 자산 키면 404를 반환한다', async () => {
    const response = await loader(
      routeArgs(new Request('https://chaen.dev/api/pdf/file/unknown'), {
        params: {
          assetKey: 'unknown',
        },
      }),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: 'Not Found',
    });
  });

  it('권한이나 파일이 없으면, 기록 없이 없는 주소와 같은 404를 반환해야 한다', async () => {
    vi.mocked(readGrantedDefaultDocument).mockResolvedValue(null);

    const response = await loader(
      routeArgs(new Request('https://chaen.dev/api/pdf/file/resume-en'), {
        params: {
          assetKey: 'resume-en',
        },
      }),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: 'Not Found',
    });
    expect(createPdfDownloadLog).not.toHaveBeenCalled();
  });

  it('방문자가 IP와 나라 헤더를 꾸며 보내도, 다운로드 기록에는 Cloudflare가 넣은 값만 남아야 한다', async () => {
    vi.mocked(readGrantedDefaultDocument).mockResolvedValue(new Response('pdf'));
    vi.mocked(createPdfDownloadLog).mockResolvedValue(true);

    const response = await loader(
      routeArgs(
        new Request('https://chaen.dev/api/pdf/file/resume-ko?source=resume-page', {
          headers: {
            referer: 'https://chaen.dev/ko/resume?utm_source=linkedin&utm_medium=social',
            'user-agent':
              'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
            'cf-connecting-ip': '203.0.113.10',
            'cf-ipcountry': 'kr',
            'x-forwarded-for': '198.51.100.7',
            'x-vercel-ip-country': 'us',
          },
        }),
        {
          params: {
            assetKey: 'resume-ko',
          },
        },
      ),
    );

    expect(createPdfDownloadLog).toHaveBeenCalledWith({
      assetKey: 'resume-ko',
      countryCode: 'KR',
      deviceType: 'mobile',
      fileLocale: 'ko',
      ip: '203.0.113.10',
      kind: 'resume',
      referer: 'https://chaen.dev',
      refererPath: '/ko/resume',
      source: 'resume-page',
      utmSource: 'linkedin',
    });
    expect(response.status).toBe(200);
  });

  it('로그 저장이 실패해도 파일을 내려보내고 에러를 기록한다', async () => {
    vi.mocked(readGrantedDefaultDocument).mockResolvedValue(new Response('pdf'));
    vi.mocked(createPdfDownloadLog).mockRejectedValue(new Error('temporary failure'));

    const response = await loader(
      routeArgs(
        new Request('https://chaen.dev/api/pdf/file/portfolio-en?source=project-page', {
          headers: {
            referer: 'https://chaen.dev/ko/project?utm_source=github',
          },
        }),
        {
          params: {
            assetKey: 'portfolio-en',
          },
        },
      ),
    );

    expect(createPdfDownloadLog).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    await Promise.resolve();
    expect(consoleErrorSpy).toHaveBeenCalledWith('[api/pdf/file] createPdfDownloadLog crashed', {
      assetKey: 'portfolio-en',
      error: expect.any(Error),
      source: 'project-page',
    });
  });

  it('source와 asset kind가 맞지 않으면 로그를 남기지 않는다', async () => {
    vi.mocked(readGrantedDefaultDocument).mockResolvedValue(new Response('pdf'));

    const response = await loader(
      routeArgs(new Request('https://chaen.dev/api/pdf/file/resume-ko?source=project-page'), {
        params: {
          assetKey: 'resume-ko',
        },
      }),
    );

    expect(createPdfDownloadLog).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
  });

  it('로그 Promise가 끝나기 전에 파일 응답을 반환한다', async () => {
    let resolveLog: ((value: boolean) => void) | undefined;
    vi.mocked(readGrantedDefaultDocument).mockResolvedValue(new Response('pdf'));
    vi.mocked(createPdfDownloadLog).mockImplementation(
      () =>
        new Promise(resolve => {
          resolveLog = resolve;
        }),
    );

    const response = await loader(
      routeArgs(
        new Request('https://chaen.dev/api/pdf/file/resume-ko?source=resume-page', {
          headers: {
            referer: 'https://chaen.dev/ko/resume?utm_source=linkedin',
          },
        }),
        {
          params: {
            assetKey: 'resume-ko',
          },
        },
      ),
    );

    expect(response.status).toBe(200);
    expect(resolveLog).toBeTypeOf('function');

    if (resolveLog) {
      resolveLog(true);
    }
  });
});
