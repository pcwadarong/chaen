import { POST } from '@/app/api/(files)/pdf/file/[assetKey]/upload/route';

import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-pdf-file-upload';

export const action = ({ params, request }: Route.ActionArgs) =>
  runWriteRoute(request, () => POST(request, { params: Promise.resolve(params) }));
