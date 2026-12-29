import { POST } from '@/app/api/office/document/route';

import type { Route } from './+types/api-office-document';

/** 파일을 읽는 요청이라 공개 HTML 캐시를 갱신하지 않고 출처와 코드는 공통 처리기에서 확인합니다. */
export const action = ({ request }: Route.ActionArgs) => POST(request);
