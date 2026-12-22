import { GET } from '@/app/api/editor/slug-check/route';

import type { Route } from './+types/api-editor-slug-check';

export const loader = ({ request }: Route.LoaderArgs) => GET(request);
