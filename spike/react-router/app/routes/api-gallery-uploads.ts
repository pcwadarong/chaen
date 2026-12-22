import { POST } from '@/app/api/gallery/uploads/route';

import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-gallery-uploads';

export const action = ({ request }: Route.ActionArgs) =>
  runWriteRoute(request, () => POST(request));
