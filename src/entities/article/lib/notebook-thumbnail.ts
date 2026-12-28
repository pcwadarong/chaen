/** 연구 노트에서 브라우저가 직접 읽지 못하는 기존 공개 이미지 저장소만 허용합니다. */
export const isNotebookThumbnail = (url: string) => {
  if (!URL.canParse(url)) return false;
  const { origin, pathname, username, password } = new URL(url);
  if (username || password) return false;
  return (
    (origin === 'https://files.chaen.work' && pathname.startsWith('/article/thumbnails/')) ||
    (origin === 'https://velog.velcdn.com' && pathname.startsWith('/images/'))
  );
};
