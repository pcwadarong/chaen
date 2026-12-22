'use server';

import { desc, eq, sql } from 'drizzle-orm';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';

import {
  type DraftSaveResult,
  EDITOR_LOCALES,
  type PublishActionResult,
} from '@/entities/editor/model/editor-types';
import {
  createPdfFileAvailabilityCacheTag,
  createPdfFileContentCacheTag,
  PDF_FILE_CONTENT_CACHE_TAG,
  PDF_FILES_CACHE_TAG,
} from '@/entities/pdf-file/model/cache-tags';
import type {
  ResumeEditorContentMap,
  ResumeEditorState,
} from '@/entities/resume/model/resume-editor.types';
import {
  buildResumeDraftContentRecord,
  validateResumePublishState,
} from '@/entities/resume/model/resume-editor.utils';
import {
  createResumeEditorError,
  RESUME_EDITOR_ERROR_MESSAGE,
} from '@/entities/resume/model/resume-editor-error';
import { buildAdminSubPath } from '@/features/admin-session/model/admin-path';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { getDb } from '@/shared/lib/db/client';
import { resumeContents, resumeDrafts } from '@/shared/lib/db/schema';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';

const resumeContentSchema = z.object({
  body: z.string(),
  description: z.string(),
  title: z.string(),
});

const resumeEditorStateSchema = z.object({
  contents: z.object({
    en: resumeContentSchema,
    fr: resumeContentSchema,
    ja: resumeContentSchema,
    ko: resumeContentSchema,
  }),
  dirty: z.boolean(),
});

type SaveResumeDraftActionInput = {
  draftId?: string | null;
  locale?: string | null;
  state: ResumeEditorState;
};

type PublishResumeContentActionInput = {
  draftId?: string | null;
  locale?: string | null;
  state: ResumeEditorState;
};

/**
 * resume 관리자 저장/발행에서 D1 쓰기 오류를 서버 로그로 남깁니다.
 *
 * 사용자에게는 도메인 에러 코드만 노출하고, 실제 원인은 서버 로그에서 추적할 수 있게 합니다.
 *
 * @param scope 실패가 발생한 쓰기 단계 식별자
 * @param error 원본 D1 오류 또는 예외
 * @param context 디버깅에 필요한 최소 문맥 정보
 */
const logResumeEditorActionFailure = (
  scope: 'draft-insert' | 'draft-update' | 'publish',
  error: unknown,
  context: Record<string, unknown>,
) => {
  console.error(`[resume-editor] ${scope} failed`, {
    context,
    error,
  });
};

/**
 * resume 전용 draft를 upsert하고 마지막 저장 시각을 반환합니다.
 */
export const saveResumeDraftAction = async ({
  draftId,
  state,
}: SaveResumeDraftActionInput): Promise<DraftSaveResult> => {
  await requireAdmin({ onUnauthorized: 'throw' });

  const parsedState = resumeEditorStateSchema.safeParse(state);

  if (!parsedState.success) {
    throw createResumeEditorError(
      'draftSaveInvalidState',
      parsedState.error.issues[0]?.message ?? RESUME_EDITOR_ERROR_MESSAGE.draftSaveInvalidState,
    );
  }

  const db = getDb();
  const contents = buildResumeDraftContentRecord(parsedState.data.contents);
  const resolvedDraftId = draftId ?? (await resolveLatestResumeDraftId());

  if (resolvedDraftId) {
    let saved: { id: string; updatedAt: string } | undefined;

    try {
      // 저장 시각은 UPDATE 트리거가 다시 쓰는데 RETURNING에는 그 값이 안 보여서, 같은 batch에서 다시 읽습니다.
      const [, rows] = await db.batch([
        db.update(resumeDrafts).set({ contents }).where(eq(resumeDrafts.id, resolvedDraftId)),
        db
          .select({ id: resumeDrafts.id, updatedAt: resumeDrafts.updatedAt })
          .from(resumeDrafts)
          .where(eq(resumeDrafts.id, resolvedDraftId)),
      ]);
      saved = rows[0];
    } catch (error) {
      logResumeEditorActionFailure('draft-update', error, {
        draftId: resolvedDraftId,
        route: buildAdminSubPath('/resume/edit'),
      });
      throw createResumeEditorError('draftSaveFailed');
    }

    // 다른 창에서 발행해 초안이 지워졌으면 고칠 행이 없습니다.
    if (!saved) throw createResumeEditorError('draftSaveFailed');

    revalidateResumeEditorPaths();

    return { draftId: saved.id, savedAt: saved.updatedAt };
  }

  try {
    const inserted = await db
      .insert(resumeDrafts)
      .values({ contents, id: crypto.randomUUID() })
      .returning({ id: resumeDrafts.id, updatedAt: resumeDrafts.updatedAt })
      .get();

    revalidateResumeEditorPaths();

    return { draftId: inserted.id, savedAt: inserted.updatedAt };
  } catch (error) {
    logResumeEditorActionFailure('draft-insert', error, {
      route: buildAdminSubPath('/resume/edit'),
    });
    throw createResumeEditorError('draftSaveFailed');
  }
};

/**
 * resume 편집 상태를 `resume_contents`에 반영하고 public/admin 경로를 갱신합니다.
 */
export const publishResumeContentAction = async ({
  draftId,
  state,
}: PublishResumeContentActionInput): Promise<PublishActionResult> => {
  await requireAdmin({ onUnauthorized: 'throw' });

  const parsedState = resumeEditorStateSchema.safeParse(state);

  if (!parsedState.success) {
    throw createResumeEditorError(
      'publishInvalidState',
      parsedState.error.issues[0]?.message ?? RESUME_EDITOR_ERROR_MESSAGE.publishInvalidState,
    );
  }
  const validation = validateResumePublishState({
    contents: parsedState.data.contents,
  });

  if (validation.koTitle) {
    throw createResumeEditorError('missingKoTitle', validation.koTitle);
  }

  if (validation.koBody) {
    throw createResumeEditorError('missingKoBody', validation.koBody);
  }

  const db = getDb();
  const contentRows = buildResumeContentRows({ contents: parsedState.data.contents });

  try {
    // 네 언어 내용과 초안 지우기를 한 트랜잭션으로 묶어, 중간에 실패하면 반쯤 바뀐 이력서가 나가지 않게 합니다.
    await db.batch([
      db
        .insert(resumeContents)
        .values(contentRows)
        .onConflictDoUpdate({
          set: {
            body: sql`excluded.body`,
            description: sql`excluded.description`,
            title: sql`excluded.title`,
          },
          target: resumeContents.locale,
        }),
      ...(draftId ? [db.delete(resumeDrafts).where(eq(resumeDrafts.id, draftId))] : []),
    ] as unknown as Parameters<typeof db.batch>[0]);
  } catch (error) {
    logResumeEditorActionFailure('publish', error, {
      draftId: draftId ?? null,
      route: buildAdminSubPath('/resume/edit'),
    });
    throw createResumeEditorError('publishFailed');
  }

  revalidateResumeEditorPaths();
  revalidatePdfReadCaches();
  revalidateResumePublicPaths();

  return {
    redirectPath: '/resume',
  };
};

/**
 * locale별 resume row를 DB upsert 형태로 구성합니다.
 */
const buildResumeContentRows = ({ contents }: { contents: ResumeEditorContentMap }) =>
  EDITOR_LOCALES.map(locale => ({
    body: contents[locale].body.trim(),
    description: contents[locale].description.trim(),
    locale,
    title: contents[locale].title.trim(),
  }));

/**
 * 가장 최근에 저장한 이력서 초안의 id를 찾습니다. 이력서 초안은 하나만 이어 씁니다.
 */
const resolveLatestResumeDraftId = async (): Promise<string | null> => {
  try {
    const row = await getDb()
      .select({ id: resumeDrafts.id })
      .from(resumeDrafts)
      .orderBy(desc(resumeDrafts.updatedAt))
      .limit(1)
      .get();

    return row?.id ?? null;
  } catch {
    throw createResumeEditorError('draftSaveFailed');
  }
};

/**
 * 이력서 편집과 초안 목록 화면을 다시 그리게 합니다. 관리자 화면이라 공개 HTML 캐시 번호는 올리지 않습니다.
 */
const revalidateResumeEditorPaths = () => {
  revalidatePath(buildAdminSubPath('/drafts'));
  revalidatePath(buildAdminSubPath('/resume/edit'));
};

/**
 * locale별 public resume 페이지를 모두 다시 검증하게 만듭니다.
 *
 * 현재 resume/portfolio 소개 문구는 같은 콘텐츠 테이블을 공유하므로
 * resume publish 뒤에는 project 목록도 함께 다시 검증해야 합니다.
 */
const revalidateResumePublicPaths = () => {
  EDITOR_LOCALES.forEach(locale => {
    revalidatePath(
      buildLocalizedPathname({
        locale,
        pathname: '/resume',
      }),
    );
    revalidatePath(
      buildLocalizedPathname({
        locale,
        pathname: '/project',
      }),
    );
  });
};

/**
 * PDF 소개문/가용성 cached read를 다시 검증하게 만듭니다.
 */
const revalidatePdfReadCaches = () => {
  revalidateTag(PDF_FILES_CACHE_TAG);
  revalidateTag(PDF_FILE_CONTENT_CACHE_TAG);
  revalidateTag(createPdfFileAvailabilityCacheTag('resume'));
  revalidateTag(createPdfFileAvailabilityCacheTag('portfolio'));
  revalidateTag(createPdfFileContentCacheTag('resume'));
  revalidateTag(createPdfFileContentCacheTag('portfolio'));
};
