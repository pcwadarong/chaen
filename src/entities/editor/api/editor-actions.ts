'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { z } from 'zod';

import { revalidateArticleListPath } from '@/entities/article/api/shared/revalidate-article-list-path';
import { ARTICLES_CACHE_TAG, createArticleCacheTag } from '@/entities/article/model/cache-tags';
import { checkSlugDuplicate } from '@/entities/editor/api/check-slug-duplicate';
import type { EditorContentTableConfig } from '@/entities/editor/api/editor.utils';
import {
  buildDraftFieldRecord,
  buildEditorTranslationRows,
  getEditorContentTableConfig,
  resolveEditorPublicationState,
} from '@/entities/editor/api/editor.utils';
import { createEditorError, EDITOR_ERROR_MESSAGE } from '@/entities/editor/model/editor-error';
import { validateEditorState } from '@/entities/editor/model/editor-state-utils';
import type {
  DraftSaveResult,
  EditorState,
  PublishActionResult,
  PublishSettings,
} from '@/entities/editor/model/editor-types';
import { createProjectCacheTag, PROJECTS_CACHE_TAG } from '@/entities/project/model/cache-tags';
import { getTechStackIdsBySlugs } from '@/entities/tech-stack/api/query-tech-stacks';
import { buildAdminSubPath } from '@/features/admin-session/model/admin-path';
import {
  type AppLocale,
  defaultLocale,
  isValidLocale,
  localeCookieName,
  locales,
} from '@/i18n/routing';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { isValidSlugFormat, normalizeSlugInput } from '@/shared/lib/slug/slug';
import { createOptionalServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';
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

type EditorDraftRow = {
  id: string;
  updated_at: string;
};

type EditorContentPublishRow = {
  publish_at: string | null;
  visibility: string | null;
};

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

  const supabase = createOptionalServiceRoleSupabaseClient();
  if (!supabase) throw createEditorError('serviceRoleUnavailable');
  const config = getEditorContentTableConfig(contentType);
  // 서로의 결과가 필요 없는 조회라 한 번에 보낸다. 차례로 기다리면 DB 왕복 수만큼 저장이 늦어진다
  const [existingContentPublication, normalizedRelationIds, existingDraftId] = await Promise.all([
    contentId
      ? getExistingContentPublication({
          config,
          contentId,
          supabase,
        })
      : null,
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
    existingContentPublication?.publish_at ?? null,
    existingContentPublication?.visibility,
  );
  const draftWebsiteUrl =
    contentType === 'project' ? parsedSettings.data.websiteUrl.trim() || null : null;
  const draftGithubUrl =
    contentType === 'project' ? parsedSettings.data.githubUrl.trim() || null : null;
  const draftPayload = {
    allow_comments: contentType === 'article' ? parsedSettings.data.allowComments : false,
    content: buildDraftFieldRecord(parsedState.data.translations, 'content'),
    content_id: contentId ?? null,
    content_type: contentType,
    description: buildDraftFieldRecord(parsedState.data.translations, 'description'),
    github_url: draftGithubUrl,
    publish_at:
      existingPublicationState === 'published'
        ? (existingContentPublication?.publish_at ?? null)
        : parsedSettings.data.publishAt,
    slug: normalizeSlugInput(parsedSettings.data.slug) || null,
    tags: normalizedRelationIds,
    thumbnail_url: parsedSettings.data.thumbnailUrl.trim() || null,
    title: buildDraftFieldRecord(parsedState.data.translations, 'title'),
    visibility: parsedSettings.data.visibility,
    website_url: draftWebsiteUrl,
  };
  const resolvedDraftId = draftId ?? existingDraftId;

  // 초안 없이 연 창인데 그사이 다른 창이 초안을 만들었다. 확인 없이 쓰면 그 초안을 덮는다
  if (!draftId && resolvedDraftId) throw createEditorError('draftConflict');

  if (resolvedDraftId) {
    // updated_at 을 조건에 걸어 비교와 쓰기를 한 번에 한다. 먼저 읽고 비교하면 그 사이에 다른 창이 끼어든다
    let query = supabase
      .from('drafts')
      .update({ ...draftPayload, updated_at: new Date().toISOString() })
      .eq('id', resolvedDraftId);
    if (draftId && expectedUpdatedAt) query = query.eq('updated_at', expectedUpdatedAt);
    const { data, error } = await query.select('id,updated_at').maybeSingle<EditorDraftRow>();

    if (error) throw createEditorError('draftSaveFailed');
    if (!data) throw createEditorError('draftConflict');

    revalidatePath(buildAdminSubPath('/drafts'));

    return {
      draftId: data.id,
      savedAt: data.updated_at,
    };
  }

  const { data, error } = await supabase
    .from('drafts')
    .insert(draftPayload)
    .select('id,updated_at')
    .single<EditorDraftRow>();

  if (error) throw createEditorError('draftSaveFailed');

  revalidatePath(buildAdminSubPath('/drafts'));

  return {
    draftId: data.id,
    savedAt: data.updated_at,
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

  const supabase = createOptionalServiceRoleSupabaseClient();
  if (!supabase) throw createEditorError('serviceRoleUnavailable');
  const targetContentId = contentId ?? crypto.randomUUID();
  const config = getEditorContentTableConfig(contentType);
  // 확인 조회는 서로의 결과가 필요 없어 한 번에 보내고, 쓰기는 전부 통과한 뒤에만 시작한다.
  // 태그 조회를 쓰기 뒤에 두면 조회가 실패했을 때 본문만 바뀐 채 태그가 지워진다.
  // 결과는 모두 받아 둔 뒤 차례로 판정한다. 먼저 실패한 조회가 초안 충돌 판정을 가리면 안 된다
  const [draftRead, publicationRead, duplicateRead, redirectLocaleRead, relationIdsRead] =
    await Promise.allSettled([
      draftId && expectedUpdatedAt
        ? supabase
            .from('drafts')
            .select('updated_at')
            .eq('id', draftId)
            .maybeSingle<{ updated_at: string }>()
            .then(({ data }) => data)
        : undefined,
      contentId
        ? getExistingContentPublication({
            config,
            contentId: targetContentId,
            supabase,
          })
        : null,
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
    (!currentDraft || Date.parse(currentDraft.updated_at) !== Date.parse(expectedUpdatedAt))
  )
    throw createEditorError('draftConflict');
  const existingContentPublication = unwrapSettled(publicationRead);
  const existingPublicationState = resolveEditorPublicationState(
    existingContentPublication?.publish_at ?? null,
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
      ? (existingContentPublication?.publish_at ?? null)
      : (parsedSettings.data.publishAt ?? nowIso);
  const redirectPath = getPublishRedirectPath({
    contentId: targetContentId,
    contentType,
    locale: redirectLocale,
    publishAt: effectivePublishAt,
    visibility: parsedSettings.data.visibility,
    slug: normalizedSlug,
  });
  const contentPayload =
    contentType === 'article'
      ? {
          allow_comments: parsedSettings.data.allowComments,
          publish_at: effectivePublishAt,
          slug: normalizedSlug,
          thumbnail_url: parsedSettings.data.thumbnailUrl.trim() || null,
          visibility: parsedSettings.data.visibility,
        }
      : {
          github_url: normalizedGithubUrl,
          publish_at: effectivePublishAt,
          slug: normalizedSlug,
          thumbnail_url: parsedSettings.data.thumbnailUrl.trim() || null,
          visibility: parsedSettings.data.visibility,
          website_url: normalizedWebsiteUrl,
        };

  if (contentId) {
    const { error } = await supabase
      .from(config.table)
      .update(contentPayload)
      .eq('id', targetContentId);

    if (error) throw createEditorError('publishFailed');
  } else {
    const { error } = await supabase.from(config.table).insert({
      ...contentPayload,
      created_at: nowIso,
      id: targetContentId,
    });

    if (error) throw createEditorError('publishFailed');
  }

  try {
    // 번역과 태그는 서로 다른 테이블이고 둘 다 위에서 쓴 본문 행만 참조해서 함께 보낸다.
    // 한쪽이 실패해도 다른 쪽이 끝난 뒤에 실패를 알린다. 먼저 알리면 재시도와 남은 쓰기가 겹쳐 옛 태그가 남는다
    const syncResults = await Promise.allSettled([
      syncEditorContentTranslations({
        config,
        contentId: targetContentId,
        supabase,
        translations: parsedState.data.translations,
      }),
      syncEditorContentRelations({
        config,
        contentId: targetContentId,
        relationIds,
        supabase,
      }),
    ]);
    if (syncResults.some(({ status }) => status === 'rejected'))
      throw createEditorError('publishFailed');
    await deleteEditorDrafts({
      contentId: targetContentId,
      contentType,
      draftId,
      expectedUpdatedAt,
    });
  } catch {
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
 */
const getExistingContentPublication = async ({
  config,
  contentId,
  supabase,
}: {
  config: EditorContentTableConfig;
  contentId: string;
  supabase: NonNullable<ReturnType<typeof createOptionalServiceRoleSupabaseClient>>;
}) => {
  const { data, error } = await supabase
    .from(config.table)
    .select('publish_at,visibility')
    .eq('id', contentId)
    .maybeSingle<EditorContentPublishRow>();

  if (error) {
    throw createEditorError('publishFailed');
  }

  return data ?? null;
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

  const supabase = createOptionalServiceRoleSupabaseClient();
  if (!supabase) throw createEditorError('serviceRoleUnavailable');

  if (contentType === 'resume') {
    const { error } = await supabase.from('resume_drafts').delete().eq('id', draftId);

    if (error) {
      throw createEditorError('draftDeleteFailed');
    }

    revalidatePath(buildAdminSubPath('/resume/edit'));
  } else {
    const { error } = await supabase
      .from('drafts')
      .delete()
      .eq('id', draftId)
      .eq('content_type', contentType);

    if (error) {
      throw createEditorError('draftDeleteFailed');
    }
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

  const supabase = createOptionalServiceRoleSupabaseClient();
  if (!supabase) throw createEditorError('serviceRoleUnavailable');
  const { data, error } = await supabase
    .from('drafts')
    .select('id')
    .eq('content_type', contentType)
    .eq('content_id', contentId)
    .order('updated_at', { ascending: false })
    .limit(1);

  if (error) throw new Error(`[editor] draft 탐색 실패: ${error.message}`);

  return (data?.[0] as { id: string } | undefined)?.id ?? null;
};

/**
 * slug 배열을 drafts/content relation 저장용 id 배열로 변환합니다.
 */
const getRelationIdsBySlugs = async ({
  contentType,
  slugs,
}: {
  contentType: 'article' | 'project';
  slugs: string[];
}) => {
  if (slugs.length === 0) return [];

  const supabase = createOptionalServiceRoleSupabaseClient();
  if (!supabase) throw createEditorError('serviceRoleUnavailable');

  if (contentType === 'project') {
    return getTechStackIdsBySlugs({
      slugs,
      supabase,
    });
  }

  const normalizedTagSlugs = Array.from(
    new Set(
      slugs.map(tagSlug => tagSlug.trim().toLowerCase()).filter(tagSlug => tagSlug.length > 0),
    ),
  );

  if (normalizedTagSlugs.length === 0) return [];

  const { data, error } = await supabase
    .from('tags')
    .select('id,slug')
    .in('slug', normalizedTagSlugs);

  if (error) throw new Error(`[editor] 태그 조회 실패: ${error.message}`);

  const tagIdBySlug = new Map(
    (data ?? []).map(row => [(row as { slug: string }).slug, (row as { id: string }).id]),
  );

  return normalizedTagSlugs
    .map(tagSlug => tagIdBySlug.get(tagSlug))
    .filter((tagId): tagId is string => typeof tagId === 'string');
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
 * 콘텐츠 본문 translation 테이블을 현재 editor 상태 기준으로 동기화합니다.
 */
const syncEditorContentTranslations = async ({
  config,
  contentId,
  supabase,
  translations,
}: {
  config: EditorContentTableConfig;
  contentId: string;
  supabase: NonNullable<ReturnType<typeof createOptionalServiceRoleSupabaseClient>>;
  translations: EditorState['translations'];
}) => {
  const { error: deleteError } = await supabase
    .from(config.translationTable)
    .delete()
    .eq(config.translationForeignKey, contentId);

  if (deleteError) throw new Error(`[editor] 번역 초기화 실패: ${deleteError.message}`);

  const translationRows = buildEditorTranslationRows({
    contentId,
    foreignKey: config.translationForeignKey,
    translations,
  });
  if (translationRows.length === 0) return;

  const { error: insertError } = await supabase
    .from(config.translationTable)
    .insert(translationRows);

  if (insertError) throw new Error(`[editor] 번역 저장 실패: ${insertError.message}`);
};

/**
 * 콘텐츠 relation table 연결을 현재 editor 상태 기준으로 동기화합니다.
 *
 * @param relationIds 발행 전 확인 단계에서 slug를 미리 바꿔 둔 tag/tech stack id 목록입니다.
 */
const syncEditorContentRelations = async ({
  config,
  contentId,
  relationIds,
  supabase,
}: {
  config: EditorContentTableConfig;
  contentId: string;
  relationIds: string[];
  supabase: NonNullable<ReturnType<typeof createOptionalServiceRoleSupabaseClient>>;
}) => {
  const { error: deleteError } = await supabase
    .from(config.relationTable)
    .delete()
    .eq(config.relationForeignKey, contentId);

  if (deleteError) throw new Error(`[editor] relation 초기화 실패: ${deleteError.message}`);

  if (relationIds.length === 0) return;

  const relationRows = relationIds.map(relationId => ({
    [config.relationForeignKey]: contentId,
    [config.relationIdColumn]: relationId,
  }));
  const { error: insertError } = await supabase.from(config.relationTable).insert(relationRows);
  if (insertError) throw new Error(`[editor] relation 저장 실패: ${insertError.message}`);
};

/**
 * 발행 완료 후 연결된 draft를 제거합니다.
 */
const deleteEditorDrafts = async ({
  contentId,
  contentType,
  draftId,
  expectedUpdatedAt,
}: {
  contentId: string;
  contentType: 'article' | 'project';
  draftId?: string | null;
  /** 발행 검사 뒤 다른 창이 저장했으면 그 초안은 남겨 다시 발행할 수 있게 한다 */
  expectedUpdatedAt?: string | null;
}) => {
  const supabase = createOptionalServiceRoleSupabaseClient();
  if (!supabase) throw createEditorError('serviceRoleUnavailable');
  let query = supabase.from('drafts').delete().eq('content_type', contentType);

  if (draftId) query = query.eq('id', draftId);
  else query = query.eq('content_id', contentId);
  if (draftId && expectedUpdatedAt) query = query.eq('updated_at', expectedUpdatedAt);

  const { error } = await query;
  if (error) throw new Error(`[editor] draft 정리 실패: ${error.message}`);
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
