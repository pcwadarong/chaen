import { eq } from 'drizzle-orm';

import type { PdfFileContent } from '@/entities/pdf-file/model/types';
import { getDb } from '@/shared/lib/db/client';
import { resumeContents } from '@/shared/lib/db/schema';
import { buildContentLocaleFallbackChain } from '@/shared/lib/i18n/content-locale-fallback';

import 'server-only';

/**
 * PDF 소개 콘텐츠 조회 옵션입니다.
 */
type GetPdfFileContentOptions = {
  locale: string;
  fallbackLocale?: string;
};

/**
 * D1 `resume_contents`에서 locale fallback 체인 순서대로 소개 텍스트를 조회합니다. 두 종류(`resume`, `portfolio`)가 같은 표를 씁니다.
 */
const readPdfFileContent = async ({
  locale,
}: Omit<Required<GetPdfFileContentOptions>, 'fallbackLocale'>): Promise<PdfFileContent | null> => {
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
 * 이력서와 포트폴리오가 함께 쓰는 소개 텍스트를 locale별로 조회합니다.
 * locale 데이터가 없으면 fallback locale(`ko`)을 한 번 더 조회합니다.
 */
export const getPdfFileContent = async ({
  locale,
  fallbackLocale: _fallbackLocale = 'ko',
}: GetPdfFileContentOptions): Promise<PdfFileContent | null> => {
  const normalizedLocale = locale.toLowerCase().split('-')[0] ?? 'en';

  return readPdfFileContent({
    locale: normalizedLocale,
  });
};
