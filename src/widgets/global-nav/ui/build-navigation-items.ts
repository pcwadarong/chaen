import { SITE_MENU } from '@/entities/scene/model/site-menu';
import type { GlobalNavItem } from '@/widgets/global-nav/ui/navigation-item';

type NavigationLabels = {
  admin?: string;
  articles: string;
  gallery: string;
  guest: string;
  project: string;
  resume: string;
};

type BuildGlobalNavigationItemsInput = {
  isAdmin: boolean;
  labels: NavigationLabels;
};

/**
 * 전역 네비게이션 항목을 현재 세션 상태에 맞춰 구성합니다.
 */
export const buildGlobalNavigationItems = ({
  isAdmin,
  labels,
}: BuildGlobalNavigationItemsInput): readonly GlobalNavItem[] => [
  ...SITE_MENU.map(({ id, page }) => ({ href: page, label: labels[id] })),
  ...(isAdmin ? [{ href: '/admin' as const, label: labels.admin ?? '관리자' }] : []),
];
