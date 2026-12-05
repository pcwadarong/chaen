'use client';

// 서버 컴포넌트로 두면 locale 없이 번역을 불러 next-intl 이 요청 헤더를 읽고, [locale] 아래 모든 페이지가 정적 생성에서 빠진다
import { useTranslations } from 'next-intl';
import React from 'react';

import { GenericPageLoadingSkeleton } from '@/widgets/page-loading/ui/page-loading-skeletons';

/**
 * locale 하위 라우트에 개별 loading.tsx가 없을 때 사용하는 전역 fallback입니다.
 */
const LocaleLoading = () => {
  const t = useTranslations('Common');

  return <GenericPageLoadingSkeleton loadingText={t('pageLoading')} />;
};

export default LocaleLoading;
