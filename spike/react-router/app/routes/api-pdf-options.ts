import { GET } from '@/app/api/(files)/pdf/options/[kind]/route';

import type { Route } from './+types/api-pdf-options';

export const loader = ({ params, request }: Route.LoaderArgs) =>
  GET(request, { params: Promise.resolve(params) });
