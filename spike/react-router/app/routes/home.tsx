import { Link } from '@/i18n/navigation';

import { publicHtmlHeaders } from '../html-cache';

export const headers = publicHtmlHeaders;

/** 3D 엔진을 바꾼 뒤 장면을 끼울 자리입니다. */
const Home = () => (
  <main>
    <h1>chaen</h1>
    <Link href="/articles">Articles</Link>
  </main>
);

export default Home;
