import { GET } from '@/app/api/(files)/pdf/[kind]/route';

import type { Route } from './+types/api-pdf-kind';

export const loader = ({ params, request }: Route.LoaderArgs) =>
  GET(request, { params: Promise.resolve(params) });
