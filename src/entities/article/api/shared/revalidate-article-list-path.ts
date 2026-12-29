import type { AppLocale } from '@/i18n/routing';
import { revalidatePath } from '@/shared/lib/cache/request-cache';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';

/**
 * 한 언어의 공개 글 목록을 다시 만들게 합니다.
 *
 * @param locale 다시 만들 목록의 언어입니다.
 */
export const revalidateArticleListPath = (locale: AppLocale) => {
  revalidatePath(buildLocalizedPathname({ locale, pathname: '/articles' }));
};
