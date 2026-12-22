'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { revalidateArticleListPath } from '@/entities/article/api/shared/revalidate-article-list-path';
import { ARTICLES_CACHE_TAG, createArticleCacheTag } from '@/entities/article/model/cache-tags';
import { ADMIN_LOCALE } from '@/features/admin-session/model/admin-path';
import { locales } from '@/i18n/routing';
import { validateActionInput } from '@/shared/lib/action/validate-action-input';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { getDb } from '@/shared/lib/db/client';
import { articles, drafts } from '@/shared/lib/db/schema';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';

const deleteArticleSchema = z.object({
  articleId: z.string().trim().min(1, '대상 글을 확인할 수 없습니다.'),
  articleSlug: z.string().trim().min(1, '대상 글 경로를 확인할 수 없습니다.'),
});

const ARTICLE_DELETE_FAILED = 'article.deleteFailed';

/**
 * locale별 공개 아티클 경로를 다시 검증합니다.
 */
const revalidateArticlePublicPaths = (articleSlug: string) => {
  locales.forEach(locale => {
    revalidateArticleListPath(locale);
    revalidatePath(
      buildLocalizedPathname({
        locale,
        pathname: `/articles/${articleSlug}`,
      }),
    );
  });
};

/**
 * 관리자만 공개 아티클을 삭제하고 목록으로 이동합니다.
 */
export const deleteArticleAction = async (input: { articleId: string; articleSlug: string }) => {
  const validation = validateActionInput(deleteArticleSchema, input);

  if (!validation.ok) {
    throw new Error(validation.errorMessage);
  }

  await requireAdmin({ onUnauthorized: 'throw' });

  const { articleId, articleSlug } = validation.data;
  const db = getDb();

  // 번역, 태그, 댓글은 외래 키의 ON DELETE CASCADE가 함께 지웁니다.
  // 초안은 아직 발행 전일 수 있어 외래 키가 없으므로 같은 batch에서 직접 지워, 본문만 지워지고 초안이 남는 일을 막습니다.
  await db
    .batch([
      db
        .delete(drafts)
        .where(and(eq(drafts.contentType, 'article'), eq(drafts.contentId, articleId))),
      db.delete(articles).where(eq(articles.id, articleId)),
    ])
    .catch(() => {
      throw new Error(ARTICLE_DELETE_FAILED);
    });

  revalidateArticlePublicPaths(articleSlug);
  revalidateTag(ARTICLES_CACHE_TAG);
  revalidateTag(createArticleCacheTag(articleId));

  redirect(
    buildLocalizedPathname({
      locale: ADMIN_LOCALE,
      pathname: '/articles',
    }),
  );
};
