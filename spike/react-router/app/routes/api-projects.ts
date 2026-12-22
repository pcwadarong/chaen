import { GET } from '@/app/api/projects/route';

import type { Route } from './+types/api-projects';

export const loader = ({ request }: Route.LoaderArgs) => GET(request);
