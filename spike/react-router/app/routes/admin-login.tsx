import { redirect } from 'react-router';

import { getLoginPageData } from '@/views/auth/model/get-login-page-data';
import { LoginPage } from '@/views/auth/ui/login-page';

/** 이미 관리자로 로그인했으면 로그인 화면 대신 관리자 화면으로 보냅니다. */
export const loader = async () => {
  const { redirectPath } = await getLoginPageData();
  if (redirectPath) throw redirect(redirectPath);

  return null;
};

export default LoginPage;
