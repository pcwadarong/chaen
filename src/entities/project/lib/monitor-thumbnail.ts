import { parsePublicFileUrl } from '@/shared/lib/storage/public-file-url';

/**
 * 모니터가 픽셀을 읽을 수 있도록 프로젝트의 공개 R2 파일을 같은 출처의 /files 경로로 바꿉니다.
 * 직접 입력한 HTTPS 이미지는 브라우저가 익명으로 읽습니다. CORS를 허용하지 않으면 제목만 보입니다.
 */
export const monitorThumbnailUrl = (thumbnail: string | null): string | null => {
  const url = thumbnail?.trim();
  if (!url) return null;
  const file = parsePublicFileUrl(url);
  if (file && file.bucket !== 'project') return null;
  if (!file && URL.canParse(url)) {
    const { protocol, username, password } = new URL(url);
    return protocol === 'https:' && !username && !password ? url : null;
  }
  const path = file ? `/files/project/${file.filePath}` : url;
  return /^\/(?:files\/project\/(?:thumbnails|images)\/)?[\p{L}\p{N} ._-]+\.(?:avif|gif|jpe?g|png|webp)$/iu.test(
    path,
  )
    ? encodeURI(path)
    : null;
};
