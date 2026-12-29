import { createTranslator } from 'use-intl/core';

import { messagesByLocale } from '@/i18n/messages';
import type { AppLocale } from '@/i18n/routing';

type GetTranslationsInput = { locale: string; namespace: string };

/**
 * 컴포넌트 밖의 서버 코드에서 쓰는 번역 함수를 만듭니다. 화면에서는 `useTranslations`를 씁니다.
 *
 * @param input.locale 문구의 언어입니다.
 * @param input.namespace `messages/*.json`의 묶음 이름입니다.
 * @returns 문구 키와 값을 받아 문장을 돌려주는 함수입니다.
 */
export const getTranslations = async ({ locale, namespace }: GetTranslationsInput) =>
  createTranslator({
    locale,
    messages: messagesByLocale[locale as AppLocale] as never,
    namespace: namespace as never,
  }) as unknown as (key: string, values?: Record<string, string | number>) => string;
