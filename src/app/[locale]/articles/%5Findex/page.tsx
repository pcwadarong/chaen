import ArticlesRoute, {
  generateMetadata as generateArticlesMetadata,
} from '@/app/[locale]/articles/(search)/page';

type ArticlesFirstPageRouteProps = {
  params: Promise<{ locale: string }>;
};

/**
 * 검색 조건 없는 글 목록을 미리 만들어 두는 내부 페이지입니다.
 * `next.config.ts`의 rewrite 가 조건 없는 `/{locale}/articles` 요청을 이리로 보냅니다.
 * 목록 주소는 검색 조건을 읽어 매번 서버에서 그려야 해서, 가장 많이 열리는 첫 페이지만 따로 둡니다.
 *
 * 발행·삭제·공개 전환은 `revalidateArticleListPath`로 이 주소도 함께 무효화합니다.
 * 그걸 놓쳐도 예약 발행 글이 한 시간 안에 보이게 주기를 둡니다.
 */
export const revalidate = 3600;

/**
 * 검색 조건 없는 목록과 같은 메타데이터를 냅니다. 정규 주소는 공개 주소(`/{locale}/articles`)입니다.
 *
 * @param props 언어를 담은 경로 파라미터입니다.
 * @returns 글 목록 첫 페이지의 메타데이터입니다.
 */
export const generateMetadata = ({ params }: ArticlesFirstPageRouteProps) =>
  generateArticlesMetadata({ params, searchParams: Promise.resolve({}) });

/**
 * 검색 조건 없는 글 목록을 그립니다.
 *
 * @param props 언어를 담은 경로 파라미터입니다.
 * @returns 글 목록 첫 페이지입니다.
 */
const ArticlesFirstPageRoute = ({ params }: ArticlesFirstPageRouteProps) =>
  ArticlesRoute({ params, searchParams: Promise.resolve({}) });

export default ArticlesFirstPageRoute;
