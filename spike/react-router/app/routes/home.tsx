import { getHomeMetadata } from '@/views/home/model/get-home-metadata';
import { VillageHomePage } from '@/views/home/ui/village-home-page';

import { publicHtmlHeaders } from '../html-cache';
import { toMeta } from '../seo';

import type { Route } from './+types/home';

export const headers = publicHtmlHeaders;

export const loader = async ({ params }: Route.LoaderArgs) => ({
  meta: toMeta(await getHomeMetadata({ params: Promise.resolve(params) })),
});

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

/** 캐릭터로 걸어 다니는 마을로 된 홈입니다. */
const Home = () => <VillageHomePage />;

export default Home;
