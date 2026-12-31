import { useTranslations } from 'use-intl';

import { CharacterPage } from '@/views/character/ui/character-page';

/** 주소의 언어에 맞춰 캐릭터 편집기를 엽니다. */
const CharacterRoute = () => {
  const t = useTranslations('Closet');
  return (
    <>
      <title>{t('entry')}</title>
      <CharacterPage />
    </>
  );
};
export default CharacterRoute;
