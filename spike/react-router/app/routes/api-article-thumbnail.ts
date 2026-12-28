import { GET } from '@/app/api/articles/[articleId]/thumbnail/route';

import type { Route } from './+types/api-article-thumbnail';

export const loader = ({ params, request }: Route.LoaderArgs) =>
  GET(request, { params: Promise.resolve(params) });
