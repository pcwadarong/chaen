'use client';

import React from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { useLocaleChange } from '@/features/change-preferences/model/use-locale-change';
import { useThemeChoice } from '@/features/change-preferences/model/use-theme-choice';
import { locales } from '@/i18n/routing';
import { Segmented } from '@/shared/ui/segmented/segmented';
import { ThemeIcon, themeOptions } from '@/shared/ui/theme-icon/theme-icon';

/**
 * 설정 창에 넣는 언어와 테마입니다. 3D 화면과 글 화면의 설정이 함께 씁니다.
 *
 * @param hasLocale 언어를 고를 수 있는 화면인지입니다. 관리자 화면은 한국어만 있습니다.
 */
export const ScenePreferences = ({
  hasLocale = true,
  onCustomize,
}: {
  hasLocale?: boolean;
  onCustomize?: () => void;
}) => {
  const closet = useTranslations('Closet');
  const t = useTranslations('Switchers');
  const { changeLocale, locale } = useLocaleChange();
  const { choice, setTheme } = useThemeChoice();

  return (
    <div className={rootClass}>
      {hasLocale ? (
        <Segmented
          isFull
          label={t('locale.label')}
          onChange={changeLocale}
          options={locales.map(value => ({
            ariaLabel: t(`locale.${value}`),
            label: value.toUpperCase(),
            value,
          }))}
          value={locale}
        />
      ) : null}
      <Segmented
        isFull
        label={t('theme.label')}
        onChange={setTheme}
        options={themeOptions.map(value => ({
          ariaLabel: t(`theme.${value}`),
          label: <ThemeIcon theme={value} />,
          value,
        }))}
        value={choice}
      />
      {onCustomize && (
        <button type="button" className={closetLink} onClick={onCustomize}>
          {closet('entry')}
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path
              d="m6 3 5 5-5 5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
};

const rootClass = css({ display: 'grid', gap: '2' });

const closetLink = css({
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  px: '4',
  minHeight: '10',
  background: 'surfaceMuted',
  borderRadius: 'full',
  fontSize: 'sm',
  fontWeight: 'semibold',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]' },
});
