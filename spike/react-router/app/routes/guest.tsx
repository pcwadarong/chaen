import { metadata } from '@/app/[locale]/guest/page';
import { getGuestPageData } from '@/views/guest/model/get-guest-page-data';
import { GuestPage } from '@/views/guest/ui/guest-page';

import { toMeta } from '../seo';

import type { Route } from './+types/guest';

/** 쓴 글이 새로고침한 뒤에도 바로 보여야 하므로 완성된 HTML을 저장하지 않습니다. workers/app.ts가 이 값을 봅니다. */
export const headers = () => ({ 'Cache-Control': 'private, no-cache' });

export const loader = async ({ params }: Route.LoaderArgs) => ({
  meta: toMeta(metadata),
  pageData: await getGuestPageData(params),
});

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const GuestRoute = ({ loaderData, params }: Route.ComponentProps) => (
  <GuestPage {...loaderData.pageData} key={params.locale} />
);

export default GuestRoute;
