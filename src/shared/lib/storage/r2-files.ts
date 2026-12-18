import { env } from 'cloudflare:workers';

import type { StorageBucket } from '@/shared/lib/storage/storage-path';

import 'server-only';

/** 이 코드가 쓰는 R2 버킷 기능만 적은 타입입니다. 테스트는 같은 모양의 메모리 버킷을 끼웁니다. */
export type FilesBucket = {
  get: (key: string) => Promise<FilesObjectBody | null>;
  head: (key: string) => Promise<FilesObject | null>;
  list: (options: { cursor?: string; prefix: string }) => Promise<{
    cursor?: string;
    objects: FilesObject[];
    truncated: boolean;
  }>;
};

export type FilesObject = {
  httpMetadata?: { contentType?: string };
  key: string;
  size: number;
  uploaded: Date;
};

export type FilesObjectBody = FilesObject & {
  arrayBuffer: () => Promise<ArrayBuffer>;
  body: ReadableStream;
  text: () => Promise<string>;
};

/** 옛 Supabase 버킷 중 갤러리 작품을 담던 비공개 버킷입니다. */
export type FileBucketName = StorageBucket | 'gallery-private';

/**
 * 옛 Supabase 버킷과 경로가 R2의 어느 버킷, 어느 키에 있는지 알려 줍니다.
 *
 * | 옛 버킷 | R2 버킷 | 키 |
 * | --- | --- | --- |
 * | article, project, photo | chaen-public (공개 주소 있음) | `{버킷}/{경로}` |
 * | resume | chaen-private (Worker로만 읽음) | `resume/{경로}` |
 * | gallery-private | chaen-private | `gallery/{경로}` |
 *
 * 비공개 파일이 공개 주소로 새지 않도록 버킷 자체를 나눴습니다.
 *
 * @param bucket - 옛 Supabase 버킷 이름
 * @param filePath - 버킷 안 경로
 * @returns 읽을 R2 버킷과 키
 */
export const resolveFileLocation = (
  bucket: FileBucketName,
  filePath: string,
): { bucket: FilesBucket; key: string } => {
  if (bucket === 'gallery-private')
    return { bucket: env.FILES_PRIVATE, key: `gallery/${filePath}` };
  if (bucket === 'resume') return { bucket: env.FILES_PRIVATE, key: `resume/${filePath}` };

  return { bucket: env.FILES_PUBLIC, key: `${bucket}/${filePath}` };
};

/**
 * R2 객체를 내려받기 응답으로 바꿉니다.
 *
 * @param object - R2에서 읽은 객체
 * @param options.downloadFileName - 주면 저장 창이 뜨도록 `attachment`로 보냅니다
 * @param options.cacheControl - 기본은 브라우저에 캐시하지 않음
 * @returns 파일 본문을 그대로 흘려보내는 응답
 */
export const createFileResponse = (
  object: FilesObjectBody,
  {
    cacheControl = 'private, no-store',
    downloadFileName,
  }: { cacheControl?: string; downloadFileName?: string } = {},
): Response => {
  const headers = new Headers({
    'Cache-Control': cacheControl,
    'Content-Length': String(object.size),
    'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
  });

  if (downloadFileName) {
    headers.set(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(downloadFileName)}`,
    );
  }

  return new Response(object.body, { headers });
};
