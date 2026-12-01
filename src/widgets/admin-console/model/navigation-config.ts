export type AdminConsoleSection = 'content' | 'dashboard' | 'drafts' | 'gallery' | 'resume';

type AdminConsoleNavigationItem = {
  href: string;
  label: string;
  section: AdminConsoleSection;
};

/**
 * 관리자 콘솔에서 공통으로 사용하는 섹션 네비게이션 정의입니다.
 */
export const adminConsoleNavigationItems: AdminConsoleNavigationItem[] = [
  { href: '/admin', label: 'Dashboard', section: 'dashboard' },
  { href: '/admin/content', label: 'Content', section: 'content' },
  { href: '/admin/gallery', label: 'Gallery', section: 'gallery' },
  { href: '/admin/resume', label: 'Resume', section: 'resume' },
  { href: '/admin/drafts', label: 'Drafts', section: 'drafts' },
];

/** 글과 프로젝트를 고치는 화면은 사이드바에 없고, 목록이 있는 콘텐츠에 속합니다. */
const CONTENT_PATHS = ['/admin/articles', '/admin/projects'];

/**
 * 주소가 속한 사이드바 항목을 찾습니다.
 */
export const resolveAdminSection = (pathname: string): AdminConsoleSection => {
  /** 다른 이름의 앞부분이 우연히 같은 주소를 포함하지 않게 경로 단위로 비교합니다. */
  const isUnder = (path: string) => pathname === path || pathname.startsWith(`${path}/`);

  if (CONTENT_PATHS.some(isUnder)) return 'content';

  return (
    adminConsoleNavigationItems.find(
      ({ href, section }) => section !== 'dashboard' && isUnder(href),
    )?.section ?? 'dashboard'
  );
};
