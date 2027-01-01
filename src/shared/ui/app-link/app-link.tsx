import React, { type AnchorHTMLAttributes, type Ref } from 'react';
import { Link } from 'react-router';

type AppLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  href: string;
  /** `false`면 링크에 손을 올려도 다음 화면을 미리 요청하지 않습니다. */
  prefetch?: boolean;
  ref?: Ref<HTMLAnchorElement>;
  replace?: boolean;
  /** `false`면 이동한 뒤에도 지금 스크롤 위치를 유지합니다. */
  scroll?: boolean;
  /** 페이지가 바뀌는 동안 브라우저가 이전 화면과 새 화면을 이어 줍니다. */
  viewTransition?: boolean;
};

/**
 * 주소를 그대로 쓰는 앱 안 링크입니다. 언어가 붙는 공개 주소에는 `@/i18n/navigation`의 `Link`를 씁니다.
 */
export const AppLink = ({ href, prefetch, scroll, ...props }: AppLinkProps) => (
  <Link
    {...props}
    prefetch={prefetch === false ? 'none' : 'intent'}
    preventScrollReset={scroll === false}
    to={href}
  />
);
