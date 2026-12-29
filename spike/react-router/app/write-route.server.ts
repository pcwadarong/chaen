import { flushPublicCacheVersion } from '@/shared/lib/cache/request-cache';

/**
 * `/_action` 밖에서 쓰기를 받는 API 주소(파일 올리기)를 감쌉니다.
 *
 * - 다른 사이트가 관리자 브라우저로 이 주소를 부르지 못하게 출처를 봅니다. `/_action`과 같은 규칙입니다.
 * - 공개 화면을 바꾼 쓰기면 HTML 캐시 세대 번호를 올립니다. `/_action`만 올리면 PDF를 바꿔도 이력서 화면이 한 시간 옛것으로 남습니다.
 *
 * @param request - 들어온 요청
 * @param handle - 운영 코드의 route handler를 부르는 함수
 * @returns handler의 응답. 출처가 다르면 403
 */
export const runWriteRoute = async (
  request: Request,
  handle: () => Promise<Response>,
): Promise<Response> => {
  const origin = request.headers.get('Origin');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== new URL(request.url).host) {
    return Response.json(null, { status: 403 });
  }

  try {
    return await handle();
  } finally {
    await flushPublicCacheVersion();
  }
};
