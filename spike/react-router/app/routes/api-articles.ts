import { GET } from '@/app/api/articles/route';

import type { Route } from './+types/api-articles';

export const loader = ({ request }: Route.LoaderArgs) => GET(request);
