import type { FilesBucket, FilesObjectBody } from '@/shared/lib/storage/r2-files';
import { testBindings } from '@/shared/lib/test/cloudflare-workers';

type StoredFile = { body: Uint8Array<ArrayBuffer>; contentType?: string; uploaded: Date };

/**
 * 테스트용 메모리 R2 버킷입니다. 코드가 쓰는 get, head, list, put, delete만 흉내 냅니다.
 * put의 조건은 `If-None-Match: *`(없을 때만 만들기)만 압니다.
 * list는 실제 R2처럼 키 이름 순으로 돌려주고, `pageSize`보다 많으면 cursor로 나눕니다.
 *
 * @param files - 처음 넣어 둘 파일. 키 → 내용(문자열이면 UTF-8)
 * @param options.pageSize - list 한 번에 돌려줄 개수
 * @returns 버킷과, 테스트에서 파일을 더 넣을 때 쓰는 put
 */
export const createTestFilesBucket = (
  files: Record<string, string | { body: string; contentType?: string; uploaded?: Date }> = {},
  { pageSize = 1000 }: { pageSize?: number } = {},
) => {
  const store = new Map<string, StoredFile>();
  const encoder = new TextEncoder();

  const put = (
    key: string,
    body: string | Uint8Array<ArrayBuffer>,
    contentType?: string,
    uploaded = new Date(0),
  ) => {
    store.set(key, {
      body: typeof body === 'string' ? encoder.encode(body) : body,
      contentType,
      uploaded,
    });
  };

  Object.entries(files).forEach(([key, value]) =>
    typeof value === 'string'
      ? put(key, value)
      : put(key, value.body, value.contentType, value.uploaded),
  );

  const toObject = (key: string, file: StoredFile) => ({
    httpMetadata: file.contentType ? { contentType: file.contentType } : undefined,
    key,
    size: file.body.byteLength,
    uploaded: file.uploaded,
  });

  const bucket: FilesBucket = {
    delete: async keys => {
      (Array.isArray(keys) ? keys : [keys]).forEach(key => store.delete(key));
    },
    get: async (key, options) => {
      const file = store.get(key);
      if (!file) return null;
      const range = options?.range;
      const bytes = range ? file.body.slice(range.offset, range.offset + range.length) : file.body;

      return {
        ...toObject(key, file),
        arrayBuffer: async () => bytes.slice().buffer,
        body: new Blob([bytes]).stream(),
        text: async () => new TextDecoder().decode(bytes),
      } satisfies FilesObjectBody;
    },
    head: async key => {
      const file = store.get(key);

      return file ? toObject(key, file) : null;
    },
    list: async ({ cursor, prefix }) => {
      const keys = [...store.keys()].filter(key => key.startsWith(prefix)).sort();
      const start = cursor ? Number(cursor) : 0;
      const page = keys.slice(start, start + pageSize);
      const truncated = start + pageSize < keys.length;

      return {
        cursor: truncated ? String(start + pageSize) : undefined,
        objects: page.map(key => toObject(key, store.get(key)!)),
        truncated,
      };
    },
    put: async (key, value, options) => {
      const bytes =
        typeof value === 'string'
          ? encoder.encode(value)
          : new Uint8Array(await new Response(value).arrayBuffer());
      if (options?.onlyIf?.get('If-None-Match') === '*' && store.has(key)) return null;
      const file = {
        body: bytes,
        contentType: options?.httpMetadata?.contentType,
        uploaded: new Date(),
      };
      store.set(key, file);

      return toObject(key, file);
    },
  };

  return { bucket, put, read: (key: string) => store.get(key) };
};

type TestFiles = Parameters<typeof createTestFilesBucket>[0];

/**
 * 두 R2 버킷(FILES_PUBLIC, FILES_PRIVATE)을 메모리 버킷으로 끼웁니다.
 * 테스트가 끝나면 `clearTestFilesBuckets()`로 빼야 다음 테스트에 파일이 남지 않습니다.
 *
 * @param files.public - 공개 버킷에 넣을 파일. 키는 `{버킷}/{경로}`
 * @param files.private - 비공개 버킷에 넣을 파일. 키는 `resume/...`, `gallery/...`
 * @param options.pageSize - list 한 번에 돌려줄 개수
 * @returns 끼운 두 버킷
 */
export const setTestFilesBuckets = (
  files: { private?: TestFiles; public?: TestFiles } = {},
  options?: { pageSize?: number },
) => {
  const filesPublic = createTestFilesBucket(files.public, options);
  const filesPrivate = createTestFilesBucket(files.private, options);
  testBindings.FILES_PUBLIC = filesPublic.bucket;
  testBindings.FILES_PRIVATE = filesPrivate.bucket;

  return { filesPrivate, filesPublic };
};

/** `setTestFilesBuckets()`로 끼운 버킷을 뺍니다. */
export const clearTestFilesBuckets = () => {
  delete testBindings.FILES_PUBLIC;
  delete testBindings.FILES_PRIVATE;
};
