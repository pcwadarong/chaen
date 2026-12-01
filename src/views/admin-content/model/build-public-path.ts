import { ADMIN_LOCALE } from '@/features/admin-session/model/admin-path';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';

type ContentIdentity = { id: string; slug?: string | null };

/**
 * 공개 화면의 주소를 만듭니다. 주소가 정해지지 않았으면 `null`입니다.
 */
const buildPath = (section: 'articles' | 'project', { id, slug }: ContentIdentity) =>
  slug ? `/${ADMIN_LOCALE}/${section}/${resolvePublicContentPathSegment({ id, slug })}` : null;

export const buildArticlePath = (article: ContentIdentity) => buildPath('articles', article);

export const buildProjectPath = (project: ContentIdentity) => buildPath('project', project);
