'use client';

import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { useLocaleChange } from '@/features/change-preferences/model/use-locale-change';
import { useThemeChoice } from '@/features/change-preferences/model/use-theme-choice';
import { routing } from '@/i18n/routing';
import { Segmented } from '@/shared/ui/segmented/segmented';
import { ThemeIcon, themeOptions } from '@/shared/ui/theme-icon/theme-icon';

/**
 * 설정 창에 넣는 언어와 테마입니다. 3D 화면과 글 화면의 설정이 함께 씁니다.
 *
 * @param hasLocale 언어를 고를 수 있는 화면인지입니다. 관리자 화면은 한국어만 있습니다.
 */
export const ScenePreferences = ({ hasLocale = true }: { hasLocale?: boolean }) => {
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
          options={routing.locales.map(value => ({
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
    </div>
  );
};

const rootClass = css({ display: 'grid', gap: '2' });
