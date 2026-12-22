import { getAuth } from '@/shared/lib/auth/auth';
import { syncSignedInMarker } from '@/shared/lib/auth/auth-cookie';

import type { Route } from './+types/api-auth';

/** 로그인, OTP, 로그아웃 요청을 Better Auth에 넘기고, 브라우저가 읽는 로그인 표시 쿠키를 맞춥니다. */
const handle = async ({ request }: Route.LoaderArgs | Route.ActionArgs) =>
  syncSignedInMarker(await getAuth().handler(request));

export const loader = handle;
export const action = handle;
