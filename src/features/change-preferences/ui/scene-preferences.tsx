'use client';

import React from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { useLocaleChange } from '@/features/change-preferences/model/use-locale-change';
import { useThemeChoice } from '@/features/change-preferences/model/use-theme-choice';
import { type AppLocale, locales } from '@/i18n/routing';
import { GlobeIcon } from '@/shared/ui/icons/app-icons';
import { Segmented } from '@/shared/ui/segmented/segmented';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { ThemeIcon, themeOptions } from '@/shared/ui/theme-icon/theme-icon';

/** 고르는 말은 지금 화면의 언어가 아니라 그 언어로 적어야 읽을 수 있습니다. */
const LOCALE_NAMES: Record<AppLocale, string> = {
  en: 'English',
  fr: 'Français',
  ja: '日本語',
  ko: '한국어',
};

/**
 * 설정 창에 넣는 언어와 테마입니다. 3D 화면과 글 화면의 설정이 함께 씁니다.
 *
 * @param hasLocale 언어를 고를 수 있는 화면인지입니다. 관리자 화면은 한국어만 있습니다.
 * @param isCompact 한 줄로 줄일지입니다. 캐릭터와 조작법이 먼저 보여야 하는 3D 화면에서 씁니다.
 */
export const ScenePreferences = ({
  hasLocale = true,
  isCompact = false,
}: {
  hasLocale?: boolean;
  isCompact?: boolean;
}) => {
  const t = useTranslations('Switchers');
  const { changeLocale, locale } = useLocaleChange();
  const { choice, setTheme } = useThemeChoice();

  if (isCompact)
    return (
      <div className={rowClass}>
        <label className={selectFrameClass}>
          <span className={srOnlyClass}>{t('locale.label')}</span>
          <GlobeIcon aria-hidden color="current" size={18} />
          <select
            className={selectClass}
            onChange={event => changeLocale(event.target.value as AppLocale)}
            value={locale}
          >
            {locales.map(value => (
              <option key={value} lang={value} value={value}>
                {LOCALE_NAMES[value]}
              </option>
            ))}
          </select>
        </label>
        <div aria-label={t('theme.label')} className={themesClass} role="group">
          {themeOptions.map(value => (
            <button
              aria-label={t(`theme.${value}`)}
              aria-pressed={choice === value}
              className={themeClass}
              key={value}
              onClick={() => setTheme(value)}
              type="button"
            >
              <ThemeIcon theme={value} />
            </button>
          ))}
        </div>
      </div>
    );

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
    </div>
  );
};

const rootClass = css({ display: 'grid', gap: '2' });

const rowClass = css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between' });

const selectFrameClass = css({ display: 'flex', alignItems: 'center', gap: '1.5' });

/** 글자를 16px보다 줄이면 iOS Safari가 누를 때 화면을 확대합니다. */
const selectClass = css({
  minHeight: '11',
  color: 'text',
  backgroundColor: 'transparent',
  fontSize: 'md',
  fontWeight: 'medium',
  cursor: 'pointer',
  borderRadius: 'md',
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]' },
});

const themesClass = css({ display: 'flex', mr: '-2' });

const themeClass = css({
  display: 'grid',
  placeItems: 'center',
  width: '11',
  height: '11',
  borderRadius: 'full',
  cursor: 'pointer',
  opacity: '0.5',
  '@media (hover: hover)': { _hover: { opacity: '1' } },
  '&[aria-pressed="true"]': { opacity: '1', color: 'primary' },
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[-2px]' },
});
