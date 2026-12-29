import { vi } from 'vitest';

import { getProjectListMetadata } from '@/views/project/model/get-project-list-metadata';

vi.mock('@/i18n/get-translations', () => ({
  getTranslations: vi.fn(async () => (key: string) => {
    if (key === 'showcaseTitle') return '프로젝트 아카이브';
    if (key === 'showcaseDescription') {
      return '작업한 프로젝트와 그 안에 쌓인 기록들을 함께 정리합니다.';
    }

    return key;
  }),
}));

describe('getProjectListMetadata', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://chaen.dev';
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  });

  it('프로젝트 목록 메타데이터에 placeholder OG 이미지와 alternates를 포함한다', async () => {
    await expect(
      getProjectListMetadata({
        locale: 'ko',
      }),
    ).resolves.toMatchObject({
      // project 아카이브는 canonical 신호만 노출한다(hreflang alternates 미제공).
      alternates: {
        canonical: 'https://chaen.dev/ko/project',
      },
      description: '작업한 프로젝트와 그 안에 쌓인 기록들을 함께 정리합니다.',
      openGraph: {
        images: ['https://chaen.dev/thumbnail.png'],
        url: 'https://chaen.dev/ko/project',
      },
      title: '프로젝트 아카이브',
      twitter: {
        images: ['https://chaen.dev/thumbnail.png'],
      },
    });
  });
});
