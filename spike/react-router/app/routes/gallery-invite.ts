import { GET } from '@/app/[locale]/gallery/invite/[code]/route';

import type { Route } from './+types/gallery-invite';

/** 초대 링크의 코드를 입장권 쿠키로 바꾸고 코드가 없는 주소로 보냅니다. */
export const loader = ({ params, request }: Route.LoaderArgs) =>
  GET(request, { params: Promise.resolve(params) });
