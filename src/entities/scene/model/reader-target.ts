/** 3D를 떠나지 않고 창에서 읽을 수 있는 것입니다. 글과 프로젝트는 공개 주소의 마지막 칸으로 구분합니다. */
export type ReaderTarget =
  | { kind: 'resume' }
  | { kind: 'articles'; slug: string }
  | { kind: 'project'; slug: string };

/** 읽고 있는 것을 적어 두는 주소의 검색 조건 이름입니다. */
export const READER_PARAM = 'read';

/**
 * 읽을 것을 주소에 적을 문자열로 바꿉니다.
 *
 * @param target 창에서 읽을 것입니다.
 * @returns `resume`, `articles/<slug>`, `project/<slug>` 중 하나입니다.
 */
export const formatReaderTarget = (target: ReaderTarget) =>
  target.kind === 'resume' ? target.kind : `${target.kind}/${target.slug}`;

/**
 * 주소에 적힌 값에서 읽을 것을 찾습니다. 손으로 고친 주소도 들어오므로 모르는 값은 버립니다.
 *
 * @param value `read` 검색 조건의 값입니다.
 * @returns 읽을 것입니다. 알 수 없는 값이면 `null`입니다.
 */
export const parseReaderTarget = (value: string | null | undefined): ReaderTarget | null => {
  if (value === 'resume') return { kind: 'resume' };
  const [, kind, slug] = value?.match(/^(articles|project)\/([^/]+)$/) ?? [];
  if (!slug) return null;

  return { kind: kind as 'articles' | 'project', slug };
};

/**
 * 본문 속 링크가 이 사이트의 글이나 프로젝트를 가리키는지 확인합니다.
 *
 * @param href 링크의 절대 주소입니다.
 * @param origin 지금 사이트의 출처입니다.
 * @returns 같은 창에서 열 수 있으면 읽을 것, 아니면 `null`입니다.
 */
export const readerTargetFromLink = (href: string, origin: string): ReaderTarget | null => {
  if (!URL.canParse(href)) return null;
  const url = new URL(href);
  if (url.origin !== origin) return null;
  const [, kind, slug] =
    url.pathname.match(/^(?:\/(?:ko|en|ja|fr))?\/(articles|project)\/([^/]+)\/?$/) ?? [];
  if (!slug) return null;

  try {
    return { kind: kind as 'articles' | 'project', slug: decodeURIComponent(slug) };
  } catch {
    return null;
  }
};
