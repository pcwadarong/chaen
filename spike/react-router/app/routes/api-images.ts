import { POST } from '@/app/api/(files)/images/route';

import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-images';

export const action = ({ request }: Route.ActionArgs) =>
  runWriteRoute(request, () => POST(request));
