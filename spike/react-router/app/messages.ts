import type { AppLocale } from '@/i18n/routing';

import en from '../../../messages/en.json';
import fr from '../../../messages/fr.json';
import ja from '../../../messages/ja.json';
import ko from '../../../messages/ko.json';

/** 서버에서만 불러옵니다. 브라우저에는 현재 언어의 문구만 loader 데이터로 보냅니다. */
export const messagesByLocale = { en, fr, ja, ko } as unknown as Record<AppLocale, typeof ko>;
