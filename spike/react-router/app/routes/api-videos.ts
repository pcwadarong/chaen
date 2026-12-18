import { POST } from '@/app/api/(files)/videos/route';

import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-videos';

export const action = ({ request }: Route.ActionArgs) =>
  runWriteRoute(request, () => POST(request));
