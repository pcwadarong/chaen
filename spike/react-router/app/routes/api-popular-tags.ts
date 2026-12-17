import { GET } from '@/app/api/(content)/article-popular-tags/route';

import type { Route } from './+types/api-popular-tags';

export const loader = ({ request }: Route.LoaderArgs) => GET(request);
