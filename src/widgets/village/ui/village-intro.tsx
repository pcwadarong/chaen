import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { Link } from '@/i18n/navigation';
import { CONTACT_GITHUB_URL, CONTACT_LINKEDIN_URL } from '@/shared/config/contact-links';
import { ArrowUpIcon, GithubIcon, LinkedInIcon } from '@/shared/ui/icons/app-icons';
import { VillagePicture } from '@/widgets/village/ui/village-picture';

const CONTACTS = [
  { href: CONTACT_GITHUB_URL, Icon: GithubIcon, name: 'GitHub', size: 20 },
  { href: CONTACT_LINKEDIN_URL, Icon: LinkedInIcon, name: 'LinkedIn', size: 26 },
] as const;

type VillageIntroProps = {
  /** 그림을 눌러 3D로 들어갈 때, 그림이 시작하는 높이(px)를 알립니다. */
  onEnter: (top: number) => void;
};

/** 글로 보는 홈입니다. 이름과 소개 아래에 마을 그림이 있고, 누르면 3D 마을로 들어갑니다. */
export const VillageIntro = ({ onEnter }: VillageIntroProps) => {
  const t = useTranslations('Village');

  return (
    <div className={rootClass} data-app-fullbleed="">
      <div className={helloClass}>
        <div className={copyClass}>
          <h1 className={nameClass}>CHAEN</h1>
          <p className={introClass}>{t('intro')}</p>
        </div>
        <ul className={contactsClass}>
          {CONTACTS.map(({ href, Icon, name, size }) => (
            <li key={name}>
              <a className={contactClass} href={href} rel="noopener noreferrer" target="_blank">
                <Icon aria-hidden="true" color="current" size={size} />
                {name}
                <span aria-hidden="true" className={arrowBoxClass}>
                  <ArrowUpIcon className={arrowClass} color="current" size={18} />
                  <ArrowUpIcon className={nextArrowClass} color="current" size={18} />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <Link
        className={pictureClass}
        href="/"
        onClick={event => {
          // 새 탭으로 열면 이 화면은 그대로 남습니다.
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          onEnter(event.currentTarget.getBoundingClientRect().top);
        }}
        prefetch={false}
      >
        <VillagePicture />
        <span className={enterClass}>{t('enter')}</span>
      </Link>
    </div>
  );
};

const rootClass = css({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '[calc(100dvh - var(--global-nav-height, 4.5rem))]',
});

/* 헤더의 로고와 왼쪽 끝을 맞춥니다. */
const helloClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  columnGap: '10',
  rowGap: '4',
  pl: {
    base: '[max(var(--spacing-4), env(safe-area-inset-left))]',
    md: '[max(var(--spacing-6), env(safe-area-inset-left))]',
  },
  pr: {
    base: '[max(var(--spacing-4), env(safe-area-inset-right))]',
    md: '[max(var(--spacing-6), env(safe-area-inset-right))]',
  },
  pt: { base: '5', md: '8' },
  pb: { base: '6', md: '9' },
});

const copyClass = css({ display: 'grid', gap: '3', flex: '[0 1 38rem]' });

const nameClass = css({
  fontSize: { base: '4xl', md: '6xl' },
  fontWeight: 'extrabold',
  lineHeight: 'none',
  letterSpacing: '[-0.02em]',
});

const introClass = css({
  color: 'muted',
  fontSize: { base: 'md', md: 'lg' },
  lineHeight: 'relaxed',
  wordBreak: 'keep-all',
});

const contactsClass = css({ display: 'flex', flexWrap: 'wrap', columnGap: '6' });

const contactClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2',
  minHeight: '11',
  color: 'text',
  fontWeight: 'semibold',
  transition: '[color 180ms ease-out]',
  '@media (hover: hover)': { _hover: { color: 'primary' } },
  _focusVisible: {
    color: 'primary',
    outline: '[2px solid var(--colors-focus-ring)]',
    outlineOffset: '[2px]',
    borderRadius: 'sm',
  },
  _motionReduce: { transition: '[none]' },
});

/* 화살표가 오른쪽 위로 빠져나가고, 같은 화살표가 왼쪽 아래에서 따라 들어옵니다. */
const arrowBoxClass = css({
  position: 'relative',
  display: 'block',
  width: '[1.125rem]',
  height: '[1.125rem]',
  overflow: 'hidden',
});

const arrowClass = css({
  position: 'absolute',
  inset: '0',
  rotate: '[45deg]',
  transition: '[translate 280ms cubic-bezier(0.32, 0.72, 0, 1)]',
  '@media (hover: hover)': { 'a:hover &': { translate: '[110% -110%]' } },
  'a:focus-visible &': { translate: '[110% -110%]' },
  _motionReduce: { transition: '[none]' },
});

const nextArrowClass = css({
  position: 'absolute',
  inset: '0',
  rotate: '[45deg]',
  translate: '[-110% 110%]',
  transition: '[translate 280ms cubic-bezier(0.32, 0.72, 0, 1)]',
  '@media (hover: hover)': { 'a:hover &': { translate: '[0 0]' } },
  'a:focus-visible &': { translate: '[0 0]' },
  _motionReduce: { transition: '[none]' },
});

const pictureClass = css({
  position: 'relative',
  flex: '1',
  minHeight: '80',
  overflow: 'hidden',
  _focusVisible: { outline: '[3px solid var(--colors-focus-ring)]', outlineOffset: '[-3px]' },
});

/* 평소에는 그림만 보입니다. 마우스를 올리면 그림이 어두워지며 가운데에 글자가 뜹니다. */
const enterClass = css({
  position: 'absolute',
  inset: '0',
  display: 'grid',
  placeItems: 'center',
  px: '4',
  backgroundColor: '[rgb(16 20 30 / 0.5)]',
  color: 'white',
  fontSize: { base: 'lg', md: '2xl' },
  fontWeight: 'bold',
  textAlign: 'center',
  wordBreak: 'keep-all',
  opacity: '0',
  transition: '[opacity 260ms ease-out]',
  '@media (hover: hover)': { 'a:hover &': { opacity: '1' } },
  'a:is(:focus-visible, :active) &': { opacity: '1' },
  _motionReduce: { transition: '[none]' },
});
