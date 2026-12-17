import {
  redirect as routerRedirect,
  useLocation,
  useNavigate,
  useSearchParams as useRouterSearchParams,
} from 'react-router';

export const useSearchParams = () => useRouterSearchParams()[0];
export const usePathname = () => useLocation().pathname;
export const useRouter = () => {
  const navigate = useNavigate();

  return {
    push: (href: string) => void navigate(href),
    replace: (href: string) => void navigate(href, { replace: true }),
    refresh: () => void navigate(0),
  };
};
export const redirect = (href: string): never => {
  throw routerRedirect(href);
};
export const notFound = (): never => {
  throw new Response(null, { status: 404 });
};
