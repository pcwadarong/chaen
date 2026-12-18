'use server';

import { and, desc, eq, sql } from 'drizzle-orm';
import { revalidatePath, revalidateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { z } from 'zod';

import { revalidateArticleListPath } from '@/entities/article/api/shared/revalidate-article-list-path';
import { ARTICLES_CACHE_TAG, createArticleCacheTag } from '@/entities/article/model/cache-tags';
import { checkSlugDuplicate } from '@/entities/editor/api/check-slug-duplicate';
import {
  buildDraftFieldRecord,
  buildEditorTranslationRows,
  resolveEditorPublicationState,
} from '@/entities/editor/api/editor.utils';
import { getRelationIdsBySlugs } from '@/entities/editor/api/editor-relations';
import { createEditorError, EDITOR_ERROR_MESSAGE } from '@/entities/editor/model/editor-error';
import { validateEditorState } from '@/entities/editor/model/editor-state-utils';
import type {
  DraftSaveResult,
  EditorState,
  PublishActionResult,
  PublishSettings,
} from '@/entities/editor/model/editor-types';
import { createProjectCacheTag, PROJECTS_CACHE_TAG } from '@/entities/project/model/cache-tags';
import { buildAdminSubPath } from '@/features/admin-session/model/admin-path';
import {
  type AppLocale,
  defaultLocale,
  isValidLocale,
  localeCookieName,
  locales,
} from '@/i18n/routing';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { getDb } from '@/shared/lib/db/client';
import {
  articles,
  articleTags,
  articleTranslations,
  drafts,
  projects,
  projectTechStacks,
  projectTranslations,
  resumeDrafts,
} from '@/shared/lib/db/schema';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { isValidSlugFormat, normalizeSlugInput } from '@/shared/lib/slug/slug';
import { normalizeHttpUrl } from '@/shared/lib/url/normalize-http-url';

const translationFieldSchema = z.object({
  content: z.string(),
  description: z.string(),
  title: z.string(),
});

const editorStateSchema = z.object({
  dirty: z.boolean(),
  slug: z.string(),
  tags: z.array(z.string()),
  translations: z.object({
    en: translationFieldSchema,
    fr: translationFieldSchema,
    ja: translationFieldSchema,
    ko: translationFieldSchema,
  }),
});

const publishSettingsSchema = z.object({
  allowComments: z.boolean(),
  githubUrl: z.string(),
  publishAt: z.string().nullable(),
  slug: z.string(),
  thumbnailUrl: z.string(),
  visibility: z.enum(['public', 'private']),
  websiteUrl: z.string(),
});

type SaveEditorDraftActionInput = {
  contentId?: string;
  contentType: 'article' | 'project';
  draftId?: string | null;
  /** 이 창이 마지막으로 읽거나 저장한 draft 의 updated_at. 다르면 다른 창(또는 외부 도구)이 먼저 고친 것이다 */
  expectedUpdatedAt?: string | null;
  locale?: string | null;
  settings: PublishSettings;
  state: EditorState;
};

type PublishEditorContentActionInput = {
  contentId?: string;
  contentType: 'article' | 'project';
  draftId?: string | null;
  expectedUpdatedAt?: string | null;
  editorState: EditorState;
  locale?: string | null;
  settings: PublishSettings;
};

type DeleteEditorDraftActionInput = {
  contentType: 'article' | 'project' | 'resume';
  draftId: string;
  locale?: string | null;
};

/**
 * article/project 관리자 draft를 upsert하고 마지막 저장 시각을 반환합니다.
 */
export const saveEditorDraftAction = async ({
  contentId,
  contentType,
  draftId,
  expectedUpdatedAt,
  settings,
  state,
}: SaveEditorDraftActionInput): Promise<DraftSaveResult> => {
  await requireAdmin({ onUnauthorized: 'throw' });

  const parsedState = editorStateSchema.safeParse(state);
  const parsedSettings = publishSettingsSchema.safeParse(settings);

  if (!parsedState.success)
    throw createEditorError(
      'draftSaveInvalidState',
      parsedState.error.issues[0]?.message ?? EDITOR_ERROR_MESSAGE.draftSaveInvalidState,
    );
  if (!parsedSettings.success)
    throw createEditorError(
      'draftSaveInvalidSettings',
      parsedSettings.error.issues[0]?.message ?? EDITOR_ERROR_MESSAGE.draftSaveInvalidSettings,
    );

  // 서로의 결과가 필요 없는 조회라 한 번에 보낸다. 차례로 기다리면 DB 왕복 수만큼 저장이 늦어진다
  const [existingContentPublication, normalizedRelationIds, existingDraftId] = await Promise.all([
    contentId ? getExistingContentPublication({ contentId, contentType }) : null,
    getRelationIdsBySlugs({
      contentType,
      slugs: parsedState.data.tags,
    }),
    draftId
      ? null
      : resolveEditorDraftId({
          contentId,
          contentType,
        }),
  ]);
  const existingPublicationState = resolveEditorPublicationState(
    existingContentPublication?.publishAt ?? null,
    existingContentPublication?.visibility,
  );
  const draftWebsiteUrl =
    contentType === 'project' ? parsedSettings.data.websiteUrl.trim() || null : null;
  const draftGithubUrl =
    contentType === 'project' ? parsedSettings.data.githubUrl.trim() || null : null;
  const draftPayload = {
    allowComments: contentType === 'article' ? parsedSettings.data.allowComments : false,
    content: buildDraftFieldRecord(parsedState.data.translations, 'content'),
    contentId: contentId ?? null,
    contentType,
    description: buildDraftFieldRecord(parsedState.data.translations, 'description'),
    githubUrl: draftGithubUrl,
    publishAt:
      existingPublicationState === 'published'
        ? (existingContentPublication?.publishAt ?? null)
        : parsedSettings.data.publishAt,
    slug: normalizeSlugInput(parsedSettings.data.slug) || null,
    tags: normalizedRelationIds,
    thumbnailUrl: parsedSettings.data.thumbnailUrl.trim() || null,
    title: buildDraftFieldRecord(parsedState.data.translations, 'title'),
    visibility: parsedSettings.data.visibility,
    websiteUrl: draftWebsiteUrl,
  };
  const resolvedDraftId = draftId ?? existingDraftId;

  // 초안 없이 연 창인데 그사이 다른 창이 초안을 만들었다. 확인 없이 쓰면 그 초안을 덮는다
  if (!draftId && resolvedDraftId) throw createEditorError('draftConflict');

  const db = getDb();

  if (resolvedDraftId) {
    // updated_at 을 조건에 걸어 비교와 쓰기를 한 번에 한다. 먼저 읽고 비교하면 그 사이에 다른 창이 끼어든다.
    // 수정 시각은 트리거가 덮어쓰고 RETURNING 에는 그 값이 안 나와서, 같은 묶음에서 다시 읽는다
    const [updatedRows, savedRow] = await db
      .batch([
        db
          .update(drafts)
          .set(draftPayload)
          .where(
            draftId && expectedUpdatedAt
              ? and(
                  eq(drafts.id, resolvedDraftId),
                  eq(drafts.updatedAt, toStoredTimestamp(expectedUpdatedAt)),
                )
              : eq(drafts.id, resolvedDraftId),
          )
          .returning({ id: drafts.id }),
        db
          .select({ id: drafts.id, updatedAt: drafts.updatedAt })
          .from(drafts)
          .where(eq(drafts.id, resolvedDraftId)),
      ])
      .catch(() => {
        throw createEditorError('draftSaveFailed');
      });

    if (updatedRows.length === 0 || !savedRow[0]) throw createEditorError('draftConflict');

    revalidatePath(buildAdminSubPath('/drafts'));

    return {
      draftId: savedRow[0].id,
      savedAt: savedRow[0].updatedAt,
    };
  }

  const insertedRow = await db
    .insert(drafts)
    .values({ ...draftPayload, id: crypto.randomUUID() })
    .returning({ id: drafts.id, updatedAt: drafts.updatedAt })
    .get()
    .catch(() => {
      throw createEditorError('draftSaveFailed');
    });

  revalidatePath(buildAdminSubPath('/drafts'));

  return {
    draftId: insertedRow.id,
    savedAt: insertedRow.updatedAt,
  };
};

/**
 * article/project 발행 설정과 editor 상태를 실제 콘텐츠 테이블에 반영합니다.
 * 신규 작성과 수정 모두 저장 후 편집 화면으로 리다이렉트합니다.
 */
export const publishEditorContentAction = async ({
  contentId,
  contentType,
  draftId,
  expectedUpdatedAt,
  editorState,
  locale,
  settings,
}: PublishEditorContentActionInput): Promise<PublishActionResult> => {
  await requireAdmin({ onUnauthorized: 'throw' });

  const parsedState = editorStateSchema.safeParse(editorState);
  const parsedSettings = publishSettingsSchema.safeParse(settings);

  if (!parsedState.success)
    throw createEditorError(
      'publishInvalidState',
      parsedState.error.issues[0]?.message ?? EDITOR_ERROR_MESSAGE.publishInvalidState,
    );
  if (!parsedSettings.success)
    throw createEditorError(
      'publishInvalidSettings',
      parsedSettings.error.issues[0]?.message ?? EDITOR_ERROR_MESSAGE.publishInvalidSettings,
    );

  const validation = validateEditorState(parsedState.data.translations);

  if (!validation.canSave) throw createEditorError('missingCompleteTranslation');
  if (!parsedState.data.translations.ko.title.trim()) throw createEditorError('missingKoTitle');

  const normalizedSlug = normalizeSlugInput(parsedSettings.data.slug);
  if (!normalizedSlug) throw createEditorError('missingSlug');

  if (!isValidSlugFormat(normalizedSlug)) throw createEditorError('slugFormatInvalid');

  const normalizedWebsiteUrl =
    contentType === 'project'
      ? normalizeProjectExternalUrl(parsedSettings.data.websiteUrl, 'websiteUrlInvalid')
      : null;
  const normalizedGithubUrl =
    contentType === 'project'
      ? normalizeProjectExternalUrl(parsedSettings.data.githubUrl, 'githubUrlInvalid')
      : null;

  const targetContentId = contentId ?? crypto.randomUUID();
  const db = getDb();
  // 확인 조회는 서로의 결과가 필요 없어 한 번에 보내고, 쓰기는 전부 통과한 뒤에만 시작한다.
  // 결과는 모두 받아 둔 뒤 차례로 판정한다. 먼저 실패한 조회가 초안 충돌 판정을 가리면 안 된다
  const [draftRead, publicationRead, duplicateRead, redirectLocaleRead, relationIdsRead] =
    await Promise.allSettled([
      draftId && expectedUpdatedAt ? readDraftUpdatedAt(draftId) : undefined,
      contentId ? getExistingContentPublication({ contentId: targetContentId, contentType }) : null,
      checkSlugDuplicate(normalizedSlug, {
        excludeId: contentId ?? null,
        type: contentType,
      }),
      resolvePublishRedirectLocale(locale),
      getRelationIdsBySlugs({
        contentType,
        slugs: parsedState.data.tags,
      }).catch(() => {
        throw createEditorError('publishFailed');
      }),
    ]);
  const currentDraft = unwrapSettled(draftRead);
  // 오래된 창에서 발행하면 다른 곳에서 고친 최신 draft 를 지우고 옛 본문이 나간다.
  // 초안이 없어졌으면 다른 창이 먼저 발행했거나 지운 것이다. 그대로 두면 옛 본문으로 덮어 발행한다
  if (
    expectedUpdatedAt &&
    currentDraft !== undefined &&
    (!currentDraft || Date.parse(currentDraft.updatedAt) !== Date.parse(expectedUpdatedAt))
  )
    throw createEditorError('draftConflict');
  const existingContentPublication = unwrapSettled(publicationRead);
  const existingPublicationState = resolveEditorPublicationState(
    existingContentPublication?.publishAt ?? null,
    existingContentPublication?.visibility,
  );
  const nextPublishAtToValidate =
    existingPublicationState === 'published' ? null : parsedSettings.data.publishAt;

  if (existingPublicationState === 'published' && parsedSettings.data.publishAt !== null) {
    throw createEditorError('publishedContentCannotBeRescheduled');
  }

  if (nextPublishAtToValidate) {
    const scheduledDate = new Date(nextPublishAtToValidate);

    if (Number.isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= new Date().getTime()) {
      throw createEditorError('scheduledPublishMustBeFuture');
    }
  }

  if (unwrapSettled(duplicateRead).data.duplicate) throw createEditorError('duplicateSlug');

  const redirectLocale = unwrapSettled(redirectLocaleRead);
  const relationIds = unwrapSettled(relationIdsRead);

  const nowIso = new Date().toISOString();
  const effectivePublishAt =
    existingPublicationState === 'published'
      ? (existingContentPublication?.publishAt ?? null)
      : (parsedSettings.data.publishAt ?? nowIso);
  const redirectPath = getPublishRedirectPath({
    contentId: targetContentId,
    contentType,
    locale: redirectLocale,
    publishAt: effectivePublishAt,
    visibility: parsedSettings.data.visibility,
    slug: normalizedSlug,
  });
  const thumbnailUrl = parsedSettings.data.thumbnailUrl.trim() || null;
  const visibility = parsedSettings.data.visibility;
  const translationRows = buildEditorTranslationRows({
    translations: parsedState.data.translations,
  });
  const writes =
    contentType === 'article'
      ? buildArticleWrites({
          contentId: targetContentId,
          isNew: !contentId,
          nowIso,
          payload: {
            allowComments: parsedSettings.data.allowComments,
            publishAt: effectivePublishAt,
            slug: normalizedSlug,
            thumbnailUrl,
            visibility,
          },
          relationIds,
          translationRows,
        })
      : buildProjectWrites({
          contentId: targetContentId,
          isNew: !contentId,
          nowIso,
          payload: {
            githubUrl: normalizedGithubUrl,
            publishAt: effectivePublishAt,
            slug: normalizedSlug,
            thumbnailUrl,
            visibility,
            websiteUrl: normalizedWebsiteUrl,
          },
          relationIds,
          translationRows,
        });
  const draftGuard = draftId && expectedUpdatedAt ? { draftId, expectedUpdatedAt } : null;

  // 본문, 번역, 태그, 초안 삭제를 D1 batch 하나로 보낸다. batch 는 한 트랜잭션이라 어느 문장이 실패하면 전부 되돌린다.
  // 따로 보내면 번역 insert 가 실패했을 때 번역이 모두 지워진 글이 남고, 공개 목록이 그 글에서 멈춘다
  try {
    await db.batch([
      // 확인 조회 뒤 다른 창이 초안을 저장했으면 이 문장이 실패해 묶음 전체가 되돌아간다
      ...(draftGuard ? [buildDraftGuard(draftGuard.draftId, draftGuard.expectedUpdatedAt)] : []),
      ...writes,
      db
        .delete(drafts)
        .where(
          and(
            eq(drafts.contentType, contentType),
            draftId ? eq(drafts.id, draftId) : eq(drafts.contentId, targetContentId),
          ),
        ),
    ] as unknown as Parameters<typeof db.batch>[0]);
  } catch (error) {
    // 실패 원인이 초안 충돌이면 재시도가 아니라 새로고침을 안내해야 해서, 초안을 다시 읽어 가른다
    if (draftGuard) {
      const latestDraft = await readDraftUpdatedAt(draftGuard.draftId).catch(() => undefined);
      if (
        latestDraft === null ||
        (latestDraft &&
          Date.parse(latestDraft.updatedAt) !== Date.parse(draftGuard.expectedUpdatedAt))
      )
        throw createEditorError('draftConflict');
    }

    console.error('[editor] 발행 쓰기 실패', error);
    throw createEditorError('publishFailed');
  }

  revalidateEditorContent({
    contentId: targetContentId,
    contentType,
    slug: normalizedSlug,
  });

  return {
    redirectPath: redirectPath.startsWith('/admin')
      ? buildAdminSubPath(redirectPath.slice('/admin'.length))
      : redirectPath,
  };
};

/**
 * 발행 시점과 콘텐츠 타입에 따라 최종 redirect 경로를 계산합니다.
 */
const getPublishRedirectPath = ({
  contentId,
  contentType,
  locale,
  publishAt,
  visibility,
  slug,
}: {
  contentId: string;
  contentType: 'article' | 'project';
  locale: AppLocale;
  publishAt: string | null;
  visibility: PublishSettings['visibility'];
  slug: string;
}) => {
  if (visibility !== 'public') {
    return getEditorEditPath({
      contentId,
      contentType,
    });
  }

  const publishDate = publishAt ? new Date(publishAt) : null;
  const isScheduled =
    publishDate !== null &&
    !Number.isNaN(publishDate.getTime()) &&
    publishDate.getTime() > new Date().getTime();

  if (isScheduled) {
    return buildLocalizedPathname({
      locale,
      pathname: contentType === 'article' ? '/articles' : '/project',
    });
  }

  return buildLocalizedPathname({
    locale,
    pathname: contentType === 'article' ? `/articles/${slug}` : `/project/${slug}`,
  });
};

/**
 * `Promise.allSettled` 결과에서 값을 꺼내고, 실패였으면 원래 오류를 그대로 던집니다.
 *
 * @param result 조회 하나의 settle 결과입니다.
 * @returns 조회가 이행한 값입니다.
 */
const unwrapSettled = <T>(result: PromiseSettledResult<T>): T => {
  if (result.status === 'rejected') throw result.reason;

  return result.value;
};

const resolvePublishRedirectLocale = async (inputLocale?: string | null): Promise<AppLocale> => {
  const normalizedInputLocale = inputLocale?.trim().toLowerCase();
  if (normalizedInputLocale && isValidLocale(normalizedInputLocale)) {
    return normalizedInputLocale;
  }

  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(localeCookieName)?.value?.trim().toLowerCase();

  return cookieLocale && isValidLocale(cookieLocale) ? cookieLocale : defaultLocale;
};

/**
 * 기존 콘텐츠의 등록/공개 메타데이터를 읽어 수정 발행 규칙 판단에 사용합니다.
 *
 * @returns 행이 없으면 null입니다.
 */
const getExistingContentPublication = async ({
  contentId,
  contentType,
}: {
  contentId: string;
  contentType: 'article' | 'project';
}) => {
  const table = contentType === 'article' ? articles : projects;
  const row = await getDb()
    .select({ publishAt: table.publishAt, visibility: table.visibility })
    .from(table)
    .where(eq(table.id, contentId))
    .get()
    .catch(() => {
      throw createEditorError('publishFailed');
    });

  return row ?? null;
};

/**
 * 초안의 마지막 수정 시각을 읽습니다.
 *
 * @returns 초안이 없으면 null입니다. 다른 창이 먼저 발행했거나 지운 경우입니다.
 */
const readDraftUpdatedAt = async (draftId: string) =>
  (await getDb()
    .select({ updatedAt: drafts.updatedAt })
    .from(drafts)
    .where(eq(drafts.id, draftId))
    .get()) ?? null;

/**
 * 화면이 들고 있던 수정 시각을 DB에 저장된 모양(`toISOString()`)으로 맞춥니다.
 * 같은 시각이어도 글자 모양이 다르면 문자열 비교에서 충돌로 잘못 판정됩니다.
 *
 * @param value 화면이 보낸 수정 시각입니다.
 * @returns 읽을 수 없는 값이면 그대로 돌려줘 어떤 행과도 맞지 않게 합니다.
 */
const toStoredTimestamp = (value: string) => {
  const time = Date.parse(value);

  return Number.isNaN(time) ? value : new Date(time).toISOString();
};

/**
 * 초안이 확인 조회 때와 같은지 batch 안에서 다시 확인하는 문장입니다.
 * SQLite에는 트리거 밖에서 쓸 수 있는 RAISE가 없어, 다르면 `json()`에 JSON이 아닌 글자를 넣어 오류를 냅니다.
 * 앞에서 미리 확인하지만, 그 확인과 쓰기 사이에 다른 창이 저장할 수 있어 쓰기 묶음 안에서 한 번 더 봅니다.
 */
const buildDraftGuard = (draftId: string, expectedUpdatedAt: string) =>
  // D1 batch는 `db.run(sql)` 같은 날 문장을 받지 못해 select 빌더로 만듭니다. 행 하나짜리 `(SELECT 1)`에서 골라야 식이 반드시 계산됩니다
  getDb()
    .select({
      guard: sql`json(CASE WHEN EXISTS (SELECT 1 FROM ${drafts} WHERE ${drafts.id} = ${draftId} AND ${drafts.updatedAt} = ${toStoredTimestamp(expectedUpdatedAt)}) THEN '0' ELSE 'draft_conflict' END)`,
    })
    .from(sql`(SELECT 1)`);

type TranslationRow = ReturnType<typeof buildEditorTranslationRows>[number];

/**
 * 글 발행에 필요한 쓰기 문장(본문, 번역, 태그)을 만듭니다. 실행은 호출부의 batch가 합니다.
 */
const buildArticleWrites = ({
  contentId,
  isNew,
  nowIso,
  payload,
  relationIds,
  translationRows,
}: {
  contentId: string;
  isNew: boolean;
  nowIso: string;
  payload: Pick<
    typeof articles.$inferInsert,
    'allowComments' | 'publishAt' | 'slug' | 'thumbnailUrl' | 'visibility'
  >;
  relationIds: string[];
  translationRows: TranslationRow[];
}) => {
  const db = getDb();

  return [
    isNew
      ? db.insert(articles).values({ ...payload, createdAt: nowIso, id: contentId })
      : db.update(articles).set(payload).where(eq(articles.id, contentId)),
    db.delete(articleTranslations).where(eq(articleTranslations.articleId, contentId)),
    ...(translationRows.length > 0
      ? [
          db
            .insert(articleTranslations)
            .values(translationRows.map(row => ({ ...row, articleId: contentId }))),
        ]
      : []),
    db.delete(articleTags).where(eq(articleTags.articleId, contentId)),
    ...(relationIds.length > 0
      ? [db.insert(articleTags).values(relationIds.map(tagId => ({ articleId: contentId, tagId })))]
      : []),
  ];
};

/**
 * 프로젝트 발행에 필요한 쓰기 문장(본문, 번역, 기술 스택)을 만듭니다. 실행은 호출부의 batch가 합니다.
 */
const buildProjectWrites = ({
  contentId,
  isNew,
  nowIso,
  payload,
  relationIds,
  translationRows,
}: {
  contentId: string;
  isNew: boolean;
  nowIso: string;
  payload: Pick<
    typeof projects.$inferInsert,
    'githubUrl' | 'publishAt' | 'slug' | 'thumbnailUrl' | 'visibility' | 'websiteUrl'
  >;
  relationIds: string[];
  translationRows: TranslationRow[];
}) => {
  const db = getDb();

  return [
    isNew
      ? db.insert(projects).values({ ...payload, createdAt: nowIso, id: contentId })
      : db.update(projects).set(payload).where(eq(projects.id, contentId)),
    db.delete(projectTranslations).where(eq(projectTranslations.projectId, contentId)),
    ...(translationRows.length > 0
      ? [
          db
            .insert(projectTranslations)
            .values(translationRows.map(row => ({ ...row, projectId: contentId }))),
        ]
      : []),
    db.delete(projectTechStacks).where(eq(projectTechStacks.projectId, contentId)),
    ...(relationIds.length > 0
      ? [
          db
            .insert(projectTechStacks)
            .values(relationIds.map(techStackId => ({ projectId: contentId, techStackId }))),
        ]
      : []),
  ];
};

/**
 * 콘텐츠 타입별 관리자 편집 화면 경로를 계산합니다.
 */
const getEditorEditPath = ({
  contentId,
  contentType,
}: {
  contentId: string;
  contentType: 'article' | 'project';
}) =>
  contentType === 'article'
    ? `/admin/articles/${contentId}/edit`
    : `/admin/projects/${contentId}/edit`;

/**
 * draft 목록 화면에서 선택한 임시저장을 삭제합니다.
 * resume는 전용 `resume_drafts`, article/project는 공용 `drafts`에서 제거합니다.
 */
export const deleteEditorDraftAction = async ({
  contentType,
  draftId,
}: DeleteEditorDraftActionInput) => {
  await requireAdmin({ onUnauthorized: 'throw' });

  const db = getDb();

  if (contentType === 'resume') {
    await db
      .delete(resumeDrafts)
      .where(eq(resumeDrafts.id, draftId))
      .catch(() => {
        throw createEditorError('draftDeleteFailed');
      });

    revalidatePath(buildAdminSubPath('/resume/edit'));
  } else {
    await db
      .delete(drafts)
      .where(and(eq(drafts.id, draftId), eq(drafts.contentType, contentType)))
      .catch(() => {
        throw createEditorError('draftDeleteFailed');
      });
  }

  revalidatePath(buildAdminSubPath('/drafts'));
};

/**
 * 기존 contentId 또는 명시된 draftId 기준으로 관리자 draft id를 찾습니다.
 */
const resolveEditorDraftId = async ({
  contentId,
  contentType,
}: {
  contentId?: string;
  contentType: 'article' | 'project';
}) => {
  if (!contentId) return null;

  const row = await getDb()
    .select({ id: drafts.id })
    .from(drafts)
    .where(and(eq(drafts.contentType, contentType), eq(drafts.contentId, contentId)))
    .orderBy(desc(drafts.updatedAt))
    .limit(1)
    .get();

  return row?.id ?? null;
};

/**
 * project 외부 링크 입력을 공개 저장 가능한 http/https URL 또는 null로 정규화합니다.
 */
const normalizeProjectExternalUrl = (
  rawUrl: string,
  errorCode: 'githubUrlInvalid' | 'websiteUrlInvalid',
) => {
  const trimmed = rawUrl.trim();

  if (!trimmed) return null;

  const normalized = normalizeHttpUrl(trimmed);

  if (!normalized) {
    throw createEditorError(errorCode);
  }

  return normalized;
};

/**
 * 발행 저장 뒤 public/admin 캐시 경계를 갱신합니다.
 */
const revalidateEditorContent = ({
  contentId,
  contentType,
  slug,
}: {
  contentId: string;
  contentType: 'article' | 'project';
  locale?: string | null;
  slug: string;
}) => {
  const adminEditPath = buildAdminSubPath(
    getEditorEditPath({
      contentId,
      contentType,
    }).slice('/admin'.length),
  );
  const adminDraftsPath = buildAdminSubPath('/drafts');

  revalidatePath(adminEditPath);
  revalidatePath(adminDraftsPath);
  revalidatePublicContentPaths({
    contentType,
    slug,
  });

  if (contentType === 'article') {
    revalidateTag(ARTICLES_CACHE_TAG);
    revalidateTag(createArticleCacheTag(contentId));
    return;
  }

  revalidateTag(PROJECTS_CACHE_TAG);
  revalidateTag(createProjectCacheTag(contentId));
};

/**
 * article/project 공개 목록과 상세 경로를 전 locale 기준으로 다시 검증하게 만듭니다.
 */
const revalidatePublicContentPaths = ({
  contentType,
  slug,
}: {
  contentType: 'article' | 'project';
  slug: string;
}) => {
  locales.forEach(locale => {
    if (contentType === 'article') {
      revalidateArticleListPath(locale);
      revalidatePath(
        buildLocalizedPathname({
          locale,
          pathname: `/articles/${slug}`,
        }),
      );
      return;
    }

    revalidatePath(
      buildLocalizedPathname({
        locale,
        pathname: '/project',
      }),
    );
    revalidatePath(
      buildLocalizedPathname({
        locale,
        pathname: `/project/${slug}`,
      }),
    );
    revalidatePath(
      buildLocalizedPathname({
        locale,
        pathname: '/',
      }),
    );
  });
};
