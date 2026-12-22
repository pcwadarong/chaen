import { GET } from '@/app/api/gallery/photo-source/route';

import type { Route } from './+types/api-gallery-photo-source';

export const loader = ({ request }: Route.LoaderArgs) => GET(request);
