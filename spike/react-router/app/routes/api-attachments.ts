import { POST } from '@/app/api/(files)/attachments/route';

import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-attachments';

export const action = ({ request }: Route.ActionArgs) =>
  runWriteRoute(request, () => POST(request));
