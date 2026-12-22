import { GET } from '@/app/api/gallery/images/[artworkId]/route';

import type { Route } from './+types/api-gallery-image';

export const loader = ({ params, request }: Route.LoaderArgs) =>
  GET(request, { params: Promise.resolve(params) });
