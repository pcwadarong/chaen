'use client';

// 서버 컴포넌트로 두면 locale 없이 번역을 불러 next-intl 이 요청 헤더를 읽고, 상세 페이지가 정적 생성에서 빠진다
import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

/**
 * 프로젝트가 없을 때 보여주는 fallback 화면입니다.
 */
const ProjectDetailNotFound = () => {
  const t = useTranslations('ProjectDetail');

  return (
    <main className={pageClass}>
      <section className={panelClass}>
        <h1 className={titleClass}>{t('notFoundTitle')}</h1>
        <p className={descriptionClass}>{t('notFoundDescription')}</p>
      </section>
    </main>
  );
};

const pageClass = css({
  width: 'full',
  maxWidth: 'contentWide',
  boxSizing: 'border-box',
  mx: 'auto',
  px: '4',
  pt: '12',
  pb: '20',
});

const panelClass = css({
  display: 'grid',
  gap: '3',
  p: '7',
  borderRadius: 'lg',
  border: '[1px solid var(--colors-border)]',
  backgroundColor: 'surface',
});

const titleClass = css({
  fontSize: '[clamp(1.6rem, 3.2vw, 2.2rem)]',
  lineHeight: 'tight',
  letterSpacing: '[-0.03em]',
});

const descriptionClass = css({
  color: 'muted',
});

export default ProjectDetailNotFound;
