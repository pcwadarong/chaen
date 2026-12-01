import { ADMIN_LOCALE } from '@/features/admin-session/model/admin-path';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';

type ContentIdentity = {
  id: string;
  publish_at?: string | null;
  slug?: string | null;
  visibility?: 'private' | 'public' | null;
};

/**
 * 공개 화면의 주소를 만듭니다. 비공개이거나 예약된 글은 열어도 없는 화면이라 `null`입니다.
 */
const buildPath = (
  section: 'articles' | 'project',
  { id, publish_at, slug, visibility }: ContentIdentity,
  now: number,
) =>
  slug && visibility === 'public' && publish_at && Date.parse(publish_at) <= now
    ? `/${ADMIN_LOCALE}/${section}/${resolvePublicContentPathSegment({ id, slug })}`
    : null;

/**
 * 아티클의 공개 화면 주소를 만듭니다.
 */
export const buildArticlePath = (article: ContentIdentity, now: number) =>
  buildPath('articles', article, now);

/**
 * 프로젝트의 공개 화면 주소를 만듭니다.
 */
export const buildProjectPath = (project: ContentIdentity, now: number) =>
  buildPath('project', project, now);
