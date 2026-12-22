import { STORAGE_BUCKET, type StorageBucket } from '@/shared/lib/storage/storage-path';

/**
 * 공개 파일을 내보내는 주소입니다. 운영은 R2 공개 버킷에 붙인 `files.chaen.work`이고,
 * 로컬 시험 앱은 같은 경로를 Worker가 대신 내보내는 `http://127.0.0.1:4310/files`입니다.
 * 브라우저 코드(마크다운 첨부 링크)에서도 읽어야 해서 빌드할 때 박히는 `NEXT_PUBLIC_` 값으로 둡니다.
 */
export const PUBLIC_FILES_BASE_URL = (
  process.env.NEXT_PUBLIC_FILES_BASE_URL || 'https://files.chaen.work'
).replace(/\/+$/, '');

/** 공개 R2 버킷(`chaen-public`)에 맨 앞 폴더로 들어가는 옛 Supabase 버킷 이름입니다. */
export const PUBLIC_FILE_BUCKETS = [
  STORAGE_BUCKET.article,
  STORAGE_BUCKET.project,
  STORAGE_BUCKET.photo,
] as const;

export type PublicFileBucket = (typeof PUBLIC_FILE_BUCKETS)[number];

export const isPublicFileBucket = (value: string): value is PublicFileBucket =>
  PUBLIC_FILE_BUCKETS.includes(value as PublicFileBucket);

/**
 * 공개 파일의 주소를 만듭니다. 경로의 각 조각은 주소에 쓸 수 있게 인코딩합니다.
 *
 * @param bucket - 옛 Supabase 버킷 이름(공개 버킷 안의 맨 앞 폴더). 공개 버킷에 있는지는 `isPublicFileLocation`으로 먼저 확인합니다
 * @param filePath - 버킷 안 경로. 예: `images/abc.webp`
 * @returns `{PUBLIC_FILES_BASE_URL}/{bucket}/{filePath}`
 */
export const buildPublicFileUrl = (bucket: StorageBucket, filePath: string): string =>
  `${PUBLIC_FILES_BASE_URL}/${bucket}/${filePath.split('/').map(encodeURIComponent).join('/')}`;

/**
 * 파일 주소(`files.chaen.work/{버킷}/{경로}`)에서 버킷 이름과 버킷 안 경로를 꺼냅니다.
 *
 * 버킷 이름은 확인하지 않습니다. 이력서 첨부처럼 공개 버킷에 없는 파일도 같은 모양의 주소를 쓰고,
 * 그런 주소는 호출부가 Worker를 거치는 내려받기 경로로 바꿉니다.
 *
 * @param href - 확인할 주소
 * @returns 파일 주소 모양이 아니면 null
 */
export const parsePublicFileUrl = (href: string): { bucket: string; filePath: string } | null => {
  if (!URL.canParse(href)) return null;

  const base = new URL(`${PUBLIC_FILES_BASE_URL}/`);
  const url = new URL(href);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return null;

  const [bucket, ...encodedSegments] = url.pathname.slice(base.pathname.length).split('/');
  if (!bucket || encodedSegments.length === 0) return null;

  try {
    const filePath = encodedSegments.map(decodeURIComponent).join('/');

    return filePath ? { bucket, filePath } : null;
  } catch {
    return null;
  }
};
