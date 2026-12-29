import { redirect as routerRedirect } from 'react-router';

/**
 * 하던 일을 멈추고 다른 주소로 보냅니다. loader, action, 서버 함수에서 부릅니다.
 *
 * @param href 이동할 주소입니다. 언어를 붙이지 않고 그대로 씁니다.
 */
export const redirect: (href: string) => never = href => {
  throw routerRedirect(href);
};

/** 하던 일을 멈추고 404로 답합니다. 라우트의 ErrorBoundary가 없는 화면 안내를 그립니다. */
export const notFound: () => never = () => {
  throw new Response(null, { status: 404 });
};
