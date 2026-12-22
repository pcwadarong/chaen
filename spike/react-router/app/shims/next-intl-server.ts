import { createTranslator } from 'use-intl/core';

import type { AppLocale } from '@/i18n/routing';

import { messagesByLocale } from '../messages';

/** `getTranslations({ locale, namespace })` 호출만 지원합니다. */
export const getTranslations = async ({
  locale,
  namespace,
}: {
  locale: string;
  namespace: string;
}) =>
  createTranslator({
    locale,
    messages: messagesByLocale[locale as AppLocale] as never,
    namespace: namespace as never,
  }) as unknown as (key: string, values?: Record<string, string | number>) => string;
