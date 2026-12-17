'use client';

// 서버 컴포넌트로 두면 locale 없이 번역을 불러 next-intl 이 요청 헤더를 읽고, [locale] 아래 모든 페이지가 정적 생성에서 빠진다
import { useTranslations } from 'next-intl';

import { ArticlesPageLoadingSkeleton } from '@/widgets/page-loading/ui/page-loading-skeletons';

/**
 * 태그별 아티클 목록으로 이동하는 중 즉시 노출하는 로딩 UI입니다.
 */
const ArticleTagLoading = () => {
  const t = useTranslations('Articles');

  return <ArticlesPageLoadingSkeleton loadingText={t('loading')} />;
};

export default ArticleTagLoading;
