import { createUniqueStorageFileName } from '@/shared/lib/storage/create-unique-storage-file-name';
import {
  type ContentStorageBucket,
  createStoragePath,
  STORAGE_DIRECTORY,
} from '@/shared/lib/storage/storage-path';
import { uploadStorageFile } from '@/shared/lib/storage/upload-storage-file';

import 'server-only';

type UploadPdfFileOptions = {
  bucket: ContentStorageBucket;
  directory?: string;
  file: File;
  filePath?: string;
};

const DEFAULT_PDF_FILE_DIRECTORY = `${STORAGE_DIRECTORY.pdf}/`;

/**
 * PDF 파일을 R2에 올립니다. 이력서 PDF는 비공개 버킷, 포트폴리오 PDF는 공개 버킷에 놓입니다.
 * 업로드 파일명은 UUID 기반으로 난수화되어 덮어쓰기 위험을 줄입니다.
 */
export const uploadPdfFile = async ({
  bucket,
  directory = DEFAULT_PDF_FILE_DIRECTORY,
  file,
  filePath,
}: UploadPdfFileOptions): Promise<string> => {
  const resolvedDirectory = directory?.trim() || DEFAULT_PDF_FILE_DIRECTORY;
  const resolvedFilePath =
    filePath ?? createStoragePath(resolvedDirectory, createUniqueStorageFileName(file.name));
  const { filePath: uploadedFilePath } = await uploadStorageFile({
    bucketName: bucket,
    contentType: file.type || 'application/pdf',
    errorPrefix: 'pdf-file',
    file,
    filePath: resolvedFilePath,
  });

  return uploadedFilePath;
};
