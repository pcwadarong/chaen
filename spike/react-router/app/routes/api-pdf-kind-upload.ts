import { POST } from '@/app/api/(files)/pdf/[kind]/upload/route';

import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-pdf-kind-upload';

export const action = ({ params, request }: Route.ActionArgs) =>
  runWriteRoute(request, () => POST(request, { params: Promise.resolve(params) }));
