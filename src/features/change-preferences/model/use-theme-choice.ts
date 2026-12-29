'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

import { type ThemeOption, themeOptions } from '@/shared/ui/theme-icon/theme-icon';

/** 고를 수 있는 테마인지 확인합니다. */
const isThemeOption = (value: string | undefined): value is ThemeOption =>
  Boolean(value && themeOptions.includes(value as ThemeOption));

/**
 * 고른 테마와 테마를 바꾸는 함수입니다. 서버가 그린 화면과 어긋나지 않게, 처음에는 시스템으로 둡니다.
 */
export const useThemeChoice = () => {
  const { resolvedTheme, setTheme, theme } = useTheme();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const choice: ThemeOption =
    ([theme, resolvedTheme].find(value => isMounted && isThemeOption(value)) as
      | ThemeOption
      | undefined) ?? 'system';

  return { choice, setTheme };
};
