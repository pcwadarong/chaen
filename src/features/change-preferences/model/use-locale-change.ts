'use client';

import { useTransition } from 'react';
import { useSearchParams } from 'react-router';
import { useLocale } from 'use-intl';

import { usePathname, useRouter } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';

/**
 * 보던 주소를 유지한 채 언어를 바꿉니다.
 *
 * @returns 지금 언어, 바꾸는 중인지, 언어를 바꾸는 함수입니다.
 */
export const useLocaleChange = () => {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const query = useSearchParams()[0].toString();
  const [isPending, startTransition] = useTransition();

  /** 같은 언어를 다시 고르면 아무 일도 하지 않습니다. */
  const changeLocale = (next: AppLocale) => {
    if (next === locale) return;
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { locale: next });
    });
  };

  return { changeLocale, isPending, locale };
};
