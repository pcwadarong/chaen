import { and, desc, eq, sql } from 'drizzle-orm';

import type { EditorDraftSummary, EditorSeed } from '@/entities/editor/api/editor.types';
import {
  buildDraftTranslations,
  mergeEditorSeedWithDraft,
  normalizeEditorVisibility,
  resolveEditorPublicationState,
} from '@/entities/editor/api/editor.utils';
import { getRelationSlugsByIds } from '@/entities/editor/api/editor-relations';
import { createEmptyTranslations } from '@/entities/editor/model/editor-state-utils';
import type { EditorContentType, Locale } from '@/entities/editor/model/editor-types';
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
import { normalizeHttpUrl } from '@/shared/lib/url/normalize-http-url';

import 'server-only';

const UNTITLED_DRAFT = '(제목 없음)';

/**
 * 신규 작성 화면에서 사용하는 빈 editor seed를 구성합니다.
 */
export const createEditorSeed = (contentType: EditorContentType): EditorSeed => ({
  contentType,
  initialDraftId: null,
  initialPublicationState: 'draft',
  initialPublished: false,
  initialSavedAt: null,
  initialSettings: undefined,
  initialSlug: '',
  initialTags: [],
  initialTranslations: createEmptyTranslations(),
});

/**
 * article/project 편집 화면에서 사용할 초기 editor seed를 읽습니다.
 */
export const getEditorSeed = async ({
  contentId,
  contentType,
}: {
  contentId: string;
  contentType: 'article' | 'project';
}): Promise<EditorSeed | null> => {
  // 모두 글 id만 알면 되므로, 차례로 기다리지 않고 함께 묻습니다.
  const [contentRow, translationRows, relationIds, draftSeed] = await Promise.all([
    readContentRow({ contentId, contentType }),
    readTranslationRows({ contentId, contentType }),
    readRelationIds({ contentId, contentType }),
    getDraftSeed({ contentId, contentType }),
  ]);

  if (!contentRow) {
    return null;
  }

  const relationSlugs = await getRelationSlugsByIds({
    contentType,
    ids: relationIds,
  });

  const translations = createEmptyTranslations();

  translationRows.forEach(row => {
    const normalizedLocale = row.locale.toLowerCase();

    if (!isEditorLocale(normalizedLocale)) {
      return;
    }

    translations[normalizedLocale] = {
      content: row.content ?? '',
      description: row.description ?? '',
      title: row.title ?? '',
    };
  });

  const visibility = normalizeEditorVisibility(contentRow.visibility);
  const publishedSettings = {
    allowComments: contentType === 'article' ? contentRow.allow_comments : false,
    githubUrl: contentType === 'project' ? (normalizeHttpUrl(contentRow.github_url) ?? '') : '',
    publishAt: contentRow.publish_at,
    slug: contentRow.slug ?? '',
    thumbnailUrl: contentRow.thumbnail_url ?? '',
    visibility,
    websiteUrl: contentType === 'project' ? (normalizeHttpUrl(contentRow.website_url) ?? '') : '',
  };

  const seed: EditorSeed = {
    contentId: contentRow.id,
    contentType,
    initialDraftId: null,
    initialPublicationState: resolveEditorPublicationState(
      contentRow.publish_at,
      contentRow.visibility,
    ),
    initialPublished: true,
    initialSavedAt: contentRow.updated_at ?? contentRow.created_at,
    initialSettings: publishedSettings,
    initialSlug: contentRow.slug ?? '',
    initialTags: relationSlugs,
    initialTranslations: translations,
    // 임시저장을 덮어쓰기 전 값이라, 아래에서 draft를 합쳐도 발행본 그대로 남습니다.
    publishedSnapshot: { settings: publishedSettings, tags: relationSlugs, translations },
  };

  return draftSeed ? mergeEditorSeedWithDraft(seed, draftSeed) : seed;
};

/**
 * 신규 작성 화면에서 draftId 기반 이어쓰기 seed를 읽습니다.
 */
export const getEditorDraftSeed = async ({
  contentType,
  draftId,
}: {
  contentType: 'article' | 'project';
  draftId: string;
}): Promise<EditorSeed | null> => {
  const draftSeed = await getDraftSeed({
    contentType,
    draftId,
  });

  if (!draftSeed) {
    return null;
  }

  return mergeEditorSeedWithDraft(createEditorSeed(contentType), draftSeed);
};

/**
 * draft 목록 페이지와 route에서 사용하는 관리자용 요약 목록을 반환합니다.
 */
export const getEditorDraftSummaries = async (): Promise<EditorDraftSummary[]> => {
  const db = getDb();
  const [contentDraftRows, resumeDraftRows] = await Promise.all([
    db
      .select({
        contentId: drafts.contentId,
        contentType: drafts.contentType,
        id: drafts.id,
        title: drafts.title,
        updatedAt: drafts.updatedAt,
      })
      .from(drafts)
      .orderBy(desc(drafts.updatedAt)),
    db
      .select({
        id: resumeDrafts.id,
        // 목록에는 제목만 필요하므로, 네 언어의 본문이 든 contents를 통째로 받지 않습니다.
        title: sql<string | null>`json_extract(${resumeDrafts.contents}, '$.ko.title')`,
        updatedAt: resumeDrafts.updatedAt,
      })
      .from(resumeDrafts)
      .orderBy(desc(resumeDrafts.updatedAt)),
  ]);

  const contentDrafts = contentDraftRows.map(row => ({
    contentId: row.contentId,
    contentType: row.contentType,
    id: row.id,
    title: getKoreanDraftTitle(row.title),
    updatedAt: row.updatedAt,
  }));
  const resumeDraftItems = resumeDraftRows.map(row => ({
    contentId: null,
    contentType: 'resume' as const,
    id: row.id,
    title: typeof row.title === 'string' && row.title.trim() ? row.title : UNTITLED_DRAFT,
    updatedAt: row.updatedAt,
  }));

  return [...contentDrafts, ...resumeDraftItems].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
};

/**
 * draft JSON title에서 목록 표시용 한국어 제목만 안전하게 추출합니다.
 */
const getKoreanDraftTitle = (title: Record<string, unknown> | null) => {
  const koTitle = title?.ko;

  return typeof koTitle === 'string' && koTitle.trim().length > 0 ? koTitle : UNTITLED_DRAFT;
};

/**
 * drafts 테이블에서 이어쓰기용 editor seed를 읽습니다.
 */
const getDraftSeed = async ({
  contentId,
  contentType,
  draftId,
}: {
  contentId?: string;
  contentType: 'article' | 'project';
  draftId?: string;
}) => {
  const target = draftId
    ? eq(drafts.id, draftId)
    : contentId
      ? eq(drafts.contentId, contentId)
      : null;
  if (!target) return null;

  const draftRow = await getDb()
    .select()
    .from(drafts)
    .where(and(eq(drafts.contentType, contentType), target))
    .orderBy(desc(drafts.updatedAt))
    .limit(1)
    .get();

  if (!draftRow) {
    return null;
  }

  const tagSlugs = await getRelationSlugsByIds({
    contentType,
    ids: draftRow.tags.filter((value): value is string => typeof value === 'string'),
  });

  return {
    allowComments: contentType === 'article' ? draftRow.allowComments : false,
    contentId: draftRow.contentId,
    draftId: draftRow.id,
    githubUrl: contentType === 'project' ? (draftRow.githubUrl ?? '') : '',
    publishAt: draftRow.publishAt,
    slug: draftRow.slug ?? '',
    tags: tagSlugs,
    thumbnailUrl: draftRow.thumbnailUrl ?? '',
    translations: buildDraftTranslations({
      contentRecord: draftRow.content,
      descriptionRecord: draftRow.description,
      titleRecord: draftRow.title,
    }),
    updatedAt: draftRow.updatedAt,
    visibility: normalizeEditorVisibility(draftRow.visibility),
    websiteUrl: contentType === 'project' ? (draftRow.websiteUrl ?? '') : '',
  };
};

/**
 * 편집 화면이 쓰는 본문 행을 읽습니다. 글과 프로젝트의 열을 같은 모양으로 맞춥니다.
 *
 * @returns 행이 없으면 undefined입니다.
 */
const readContentRow = async ({
  contentId,
  contentType,
}: {
  contentId: string;
  contentType: 'article' | 'project';
}) => {
  const db = getDb();

  if (contentType === 'article') {
    const row = await db
      .select({
        allow_comments: articles.allowComments,
        created_at: articles.createdAt,
        id: articles.id,
        publish_at: articles.publishAt,
        slug: articles.slug,
        thumbnail_url: articles.thumbnailUrl,
        updated_at: articles.updatedAt,
        visibility: articles.visibility,
      })
      .from(articles)
      .where(eq(articles.id, contentId))
      .get();

    return row && { ...row, github_url: null, website_url: null };
  }

  const row = await db
    .select({
      created_at: projects.createdAt,
      github_url: projects.githubUrl,
      id: projects.id,
      publish_at: projects.publishAt,
      slug: projects.slug,
      thumbnail_url: projects.thumbnailUrl,
      updated_at: projects.updatedAt,
      visibility: projects.visibility,
      website_url: projects.websiteUrl,
    })
    .from(projects)
    .where(eq(projects.id, contentId))
    .get();

  return row && { ...row, allow_comments: false };
};

/**
 * 본문의 언어별 번역을 모두 읽습니다.
 */
const readTranslationRows = async ({
  contentId,
  contentType,
}: {
  contentId: string;
  contentType: 'article' | 'project';
}) => {
  const table = contentType === 'article' ? articleTranslations : projectTranslations;
  const foreignKey =
    contentType === 'article' ? articleTranslations.articleId : projectTranslations.projectId;

  return getDb()
    .select({
      content: table.content,
      description: table.description,
      locale: table.locale,
      title: table.title,
    })
    .from(table)
    .where(eq(foreignKey, contentId));
};

/**
 * 본문에 연결된 태그(글) 또는 기술 스택(프로젝트) id를 읽습니다.
 */
const readRelationIds = async ({
  contentId,
  contentType,
}: {
  contentId: string;
  contentType: 'article' | 'project';
}) => {
  const db = getDb();
  const rows =
    contentType === 'article'
      ? await db
          .select({ id: articleTags.tagId })
          .from(articleTags)
          .where(eq(articleTags.articleId, contentId))
      : await db
          .select({ id: projectTechStacks.techStackId })
          .from(projectTechStacks)
          .where(eq(projectTechStacks.projectId, contentId));

  return rows.map(row => row.id);
};

/**
 * 현재 editor가 다루는 locale인지 판별합니다.
 */
const isEditorLocale = (locale: string): locale is Locale =>
  locale === 'ko' || locale === 'en' || locale === 'ja' || locale === 'fr';
