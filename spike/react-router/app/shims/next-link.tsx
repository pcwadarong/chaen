import type { AnchorHTMLAttributes, Ref } from 'react';
import { Link as RouterLink } from 'react-router';

type NextLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  href: string;
  prefetch?: boolean;
  ref?: Ref<HTMLAnchorElement>;
  replace?: boolean;
  scroll?: boolean;
};

const Link = ({ href, prefetch, scroll, ...props }: NextLinkProps) => (
  <RouterLink
    {...props}
    prefetch={prefetch === false ? 'none' : 'intent'}
    preventScrollReset={scroll === false}
    to={href}
  />
);

export const useLinkStatus = () => ({ pending: false });

export default Link;
