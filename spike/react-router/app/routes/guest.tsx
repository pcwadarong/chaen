import { getGuestPageData } from '@/views/guest/model/get-guest-page-data';
import { guestMetadata } from '@/views/guest/model/guest-metadata';
import { GuestPage } from '@/views/guest/ui/guest-page';

import { toMeta } from '../seo';

import type { Route } from './+types/guest';

/** 쓴 글이 새로고침한 뒤에도 바로 보여야 하므로 완성된 HTML을 저장하지 않습니다. */
export const headers = () => ({ 'Cache-Control': 'private, no-cache' });

export const loader = async ({ params }: Route.LoaderArgs) => ({
  meta: toMeta(guestMetadata),
  pageData: await getGuestPageData(params),
});

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const GuestRoute = ({ loaderData, params }: Route.ComponentProps) => (
  <GuestPage {...loaderData.pageData} key={params.locale} />
);

export default GuestRoute;
