import { GET } from '@/app/api/(files)/pdf/availability/[kind]/route';

import type { Route } from './+types/api-pdf-availability';

export const loader = ({ params, request }: Route.LoaderArgs) =>
  GET(request, { params: Promise.resolve(params) });
