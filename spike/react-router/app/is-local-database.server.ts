/**
 * 연결된 DB가 이 컴퓨터의 가짜 DB인지 알려 줍니다.
 * 시험 앱이 운영 DB에 기록을 남기지 않도록, DB에 쓰는 코드는 모두 이 값을 먼저 봐야 합니다.
 */
export const isLocalDatabase =
  new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://none').hostname === '127.0.0.1';
