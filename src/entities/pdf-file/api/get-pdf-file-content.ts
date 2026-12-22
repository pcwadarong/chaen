import { eq } from 'drizzle-orm';
import { unstable_cacheLife as cacheLife, unstable_cacheTag as cacheTag } from 'next/cache';

import {
  createPdfFileContentCacheTag,
  PDF_FILE_CONTENT_CACHE_TAG,
  PDF_FILES_CACHE_TAG,
} from '@/entities/pdf-file/model/cache-tags';
import type { PdfFileContent, PdfFileKind } from '@/entities/pdf-file/model/types';
import { getDb } from '@/shared/lib/db/client';
import { resumeContents } from '@/shared/lib/db/schema';
import { buildContentLocaleFallbackChain } from '@/shared/lib/i18n/content-locale-fallback';

import 'server-only';

/**
 * PDF 소개 콘텐츠 조회 옵션입니다.
 */
type GetPdfFileContentOptions = {
  locale: string;
  kind?: PdfFileKind;
  fallbackLocale?: string;
};

/**
 * D1 `resume_contents`에서 locale fallback 체인 순서대로 소개 텍스트를 조회합니다. 두 종류(`resume`, `portfolio`)가 같은 표를 씁니다.
 */
const readCachedPdfFileContent = async ({
  kind,
  locale,
}: Omit<Required<GetPdfFileContentOptions>, 'fallbackLocale'>): Promise<PdfFileContent | null> => {
  'use cache';

  cacheTag(PDF_FILES_CACHE_TAG, PDF_FILE_CONTENT_CACHE_TAG, createPdfFileContentCacheTag(kind));
  // 스토리지 조회 부하를 줄이고 놓친 태그 무효화를 보완하기 위한 TTL 캐시입니다.
  cacheLife({ expire: 86400, revalidate: 3600, stale: 300 });

  const localeFallbackChain = buildContentLocaleFallbackChain(locale);

  for (const targetLocale of localeFallbackChain) {
    let row: PdfFileContent | undefined;

    try {
      row = await getDb()
        .select({
          body: resumeContents.body,
          description: resumeContents.description,
          locale: resumeContents.locale,
          title: resumeContents.title,
          updated_at: resumeContents.updatedAt,
        })
        .from(resumeContents)
        .where(eq(resumeContents.locale, targetLocale))
        .get();
    } catch {
      return null;
    }

    if (row) {
      return row;
    }
  }

  return null;
};

/**
 * 종류(`resume`, `portfolio`)에 맞는 소개 텍스트를 locale별로 조회합니다.
 * locale 데이터가 없으면 fallback locale(`ko`)을 한 번 더 조회합니다.
 */
export const getPdfFileContent = async ({
  locale,
  kind = 'resume',
  fallbackLocale: _fallbackLocale = 'ko',
}: GetPdfFileContentOptions): Promise<PdfFileContent | null> => {
  const normalizedLocale = locale.toLowerCase().split('-')[0] ?? 'en';

  return readCachedPdfFileContent({
    kind,
    locale: normalizedLocale,
  });
};
