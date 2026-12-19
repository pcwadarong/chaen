import { GET } from '@/app/api/(files)/attachments/download/route';

import type { Route } from './+types/api-attachment-download';

export const loader = ({ request }: Route.LoaderArgs) => GET(request);
