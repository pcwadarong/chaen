import { locales } from '@/i18n/routing';
import { revalidatePath } from '@/shared/lib/cache/request-cache';

/** 방명록이 바뀌면 언어별 방명록 화면을 다시 만들게 합니다. */
export const revalidateGuestbookCache = () => {
  locales.forEach(locale => {
    revalidatePath(`/${locale}/guest`);
  });
};
