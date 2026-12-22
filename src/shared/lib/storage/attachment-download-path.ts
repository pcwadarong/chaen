import { parsePublicFileUrl } from '@/shared/lib/storage/public-file-url';
import {
  type EditorContentStorageBucket,
  isEditorContentStorageBucket,
} from '@/shared/lib/storage/storage-path';

type AttachmentStorageLocation = {
  bucketName: EditorContentStorageBucket;
  filePath: string;
};

const ATTACHMENT_PATH_PREFIX = 'attachments/';

/**
 * 같은 origin의 내부 첨부 파일 다운로드 경로를 생성합니다.
 */
export const buildAttachmentDownloadPath = ({
  bucketName,
  fileName,
  filePath,
}: {
  bucketName: AttachmentStorageLocation['bucketName'];
  fileName: string;
  filePath: string;
}) => {
  const searchParams = new URLSearchParams({
    bucket: bucketName,
    fileName,
    path: `${ATTACHMENT_PATH_PREFIX}${filePath}`,
  });

  return `/api/attachments/download?${searchParams.toString()}`;
};

/**
 * 공개 파일 주소(`files.chaen.work/{버킷}/attachments/...`)에서 첨부 파일의 버킷과 경로를 꺼냅니다.
 *
 * @param href - 마크다운 본문의 링크 주소
 * @returns 콘텐츠 버킷의 첨부 파일 주소가 아니면 null
 */
export const parseAttachmentStoragePath = (href: string): AttachmentStorageLocation | null => {
  const location = parsePublicFileUrl(href);
  if (!location || !isEditorContentStorageBucket(location.bucket)) return null;
  if (!location.filePath.startsWith(ATTACHMENT_PATH_PREFIX)) return null;

  const filePath = location.filePath.slice(ATTACHMENT_PATH_PREFIX.length);

  return filePath ? { bucketName: location.bucket, filePath } : null;
};

/**
 * 첨부 파일 href가 공개 파일 주소면 파일 이름을 붙여 내려받는 내부 경로로 바꿉니다.
 */
export const resolveAttachmentDownloadHref = ({
  fileName,
  href,
}: {
  fileName: string;
  href: string;
}) => {
  const storageLocation = parseAttachmentStoragePath(href);
  if (!storageLocation) return href;

  return buildAttachmentDownloadPath({
    bucketName: storageLocation.bucketName,
    fileName,
    filePath: storageLocation.filePath,
  });
};
