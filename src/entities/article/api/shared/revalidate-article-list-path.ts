import { ARTICLES_FIRST_PAGE_INTERNAL_PATHNAME } from '@/entities/article/model/list-route';
import type { AppLocale } from '@/i18n/routing';
import { revalidatePath } from '@/shared/lib/cache/request-cache';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';

/**
 * 한 언어의 공개 글 목록을 다시 만들게 합니다.
 *
 * 검색 조건 없는 첫 페이지는 내부 주소에 미리 만들어 둔 페이지가 응답하고,
 * 공개 주소만 무효화하면 그 페이지는 다음 주기(최대 한 시간)까지 옛 목록으로 남습니다.
 *
 * @param locale 다시 만들 목록의 언어입니다.
 */
export const revalidateArticleListPath = (locale: AppLocale) => {
  revalidatePath(buildLocalizedPathname({ locale, pathname: '/articles' }));
  revalidatePath(
    buildLocalizedPathname({ locale, pathname: ARTICLES_FIRST_PAGE_INTERNAL_PATHNAME }),
  );
};
