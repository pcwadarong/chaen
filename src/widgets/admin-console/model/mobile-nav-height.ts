import { buildGlobalNavDockedTopValue } from '@/shared/lib/dom/global-nav-layout-vars';

/** 좁은 화면에서 위에 붙는 탭의 높이입니다. 틀이 재서 넣고 화면이 읽습니다. */
export const ADMIN_MOBILE_NAV_HEIGHT_CSS_VAR = '--admin-mobile-nav-height';

const buildAdminMobileNavHeightVar = () => `var(${ADMIN_MOBILE_NAV_HEIGHT_CSS_VAR}, 0px)`;

/**
 * 탭 바로 아래에 붙을 자리를 계산합니다.
 */
export const buildAdminMobileNavDockedTopValue = () =>
  `calc(${buildGlobalNavDockedTopValue()} + ${buildAdminMobileNavHeightVar()})`;

/**
 * 탭에 가려지지 않을 위쪽 여백을 계산합니다.
 */
export const buildAdminMobileWorkspacePaddingTopValue = (extraOffset = '0rem') =>
  `calc(${buildAdminMobileNavHeightVar()} + ${extraOffset})`;
