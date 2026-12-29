'use client';

import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { useThemeChoice } from '@/features/change-preferences/model/use-theme-choice';
import { Button } from '@/shared/ui/button/button';
import { Popover } from '@/shared/ui/popover/popover';
import { ThemeIcon, themeOptions } from '@/shared/ui/theme-icon/theme-icon';

/**
 * 전역 테마를 전환하는 팝오버형 스위처입니다.
 */
export const ThemeSwitcher = () => {
  const t = useTranslations('Switchers.theme');
  const { choice: activeTheme, setTheme } = useThemeChoice();

  return (
    <Popover
      label={t('label')}
      panelLabel={t('ariaLabel')}
      triggerContent={<ThemeIcon theme={activeTheme} />}
    >
      {({ closePopover }) => (
        <>
          {themeOptions.map(option => {
            const isActive = activeTheme === option;

            return (
              <Button
                aria-pressed={isActive}
                className={optionClass}
                key={option}
                onClick={() => {
                  setTheme(option);
                  closePopover();
                }}
                tone={isActive ? 'primary' : 'white'}
                type="button"
                variant={isActive ? 'solid' : 'ghost'}
                leadingVisual={<ThemeIcon theme={option} />}
              >
                {t(option)}
              </Button>
            );
          })}
        </>
      )}
    </Popover>
  );
};

const optionClass = css({
  width: 'full',
  justifyContent: 'flex-start',
  minHeight: '[2.75rem]',
  px: '4',
  py: '2',
  fontSize: 'md',
  '&[aria-pressed="false"]:hover': {
    color: 'primary',
  },
  '&[aria-pressed="false"]:focus-visible': {
    color: 'primary',
  },
});
