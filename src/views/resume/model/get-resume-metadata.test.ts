import { vi } from 'vitest';

import { getResumeMetadata } from '@/views/resume/model/get-resume-metadata';

vi.mock('@/views/resume/model/get-resume-page-data', () => ({
  getResumePageData: vi.fn(async () => ({
    content: {
      locale: 'ko',
      title: '안녕하세요 박채원입니다.',
      description: '서버 내용',
      body: '본문',
      updated_at: '2026-03-02T00:00:00.000Z',
    },
    downloadLabel: '이력서 다운로드',
    unavailableLabel: '이력서 준비 중',
  })),
}));

describe('getResumeMetadata', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://chaen.dev';
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  });

  it('이력서 메타데이터에 placeholder OG 이미지와 alternates를 포함한다', async () => {
    await expect(
      getResumeMetadata({
        locale: 'ko',
      }),
    ).resolves.toMatchObject({
      alternates: {
        canonical: 'https://chaen.dev/ko/resume',
        languages: {
          'x-default': 'https://chaen.dev/ko/resume',
          en: 'https://chaen.dev/en/resume',
          fr: 'https://chaen.dev/fr/resume',
          ja: 'https://chaen.dev/ja/resume',
          ko: 'https://chaen.dev/ko/resume',
        },
      },
      description: '서버 내용',
      openGraph: {
        images: ['https://chaen.dev/thumbnail.png'],
        url: 'https://chaen.dev/ko/resume',
      },
      title: '안녕하세요 박채원입니다.',
      twitter: {
        images: ['https://chaen.dev/thumbnail.png'],
      },
    });
  });
});
