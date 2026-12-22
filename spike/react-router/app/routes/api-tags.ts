import { GET } from '@/app/api/(content)/tags/route';

import type { Route } from './+types/api-tags';

export const loader = ({ request }: Route.LoaderArgs) => GET(request);
