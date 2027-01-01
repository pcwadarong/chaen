import type { PdfFileKind } from '@/entities/pdf-file/model/types';
import { createFileResponse, resolveFileLocation } from '@/shared/lib/storage/r2-files';
import { STORAGE_BUCKET } from '@/shared/lib/storage/storage-path';
import { uploadStorageFile } from '@/shared/lib/storage/upload-storage-file';

import 'server-only';

/** 받는 사람에게 보이는 파일명입니다. 올린 이름을 쓰면 다른 회사 이름이 적힌 채로 나갈 수 있습니다. */
const ATTACHMENT_FILE_NAME_BY_KIND: Record<PdfFileKind, string> = {
  portfolio: 'ParkChaewon-Portfolio.pdf',
  resume: 'ParkChaewon-Resume.pdf',
};

/** 공개 주소가 없는 비공개 버킷의 경로입니다. */
const getAttachmentPath = (id: string) => `documents/${id}.pdf`;

/**
 * 코드에 붙인 PDF가 있는 R2 버킷과 키를 찾습니다.
 */
const locateAttachment = (id: string) =>
  resolveFileLocation(STORAGE_BUCKET.resume, getAttachmentPath(id));

/**
 * 코드에 붙인 PDF를 받을 때 쓸 파일명을 정합니다.
 *
 * @param kind 문서 종류입니다.
 * @returns 저장 창에 뜨는 파일명입니다.
 */
export const getPdfAttachmentFileName = (kind: PdfFileKind): string =>
  ATTACHMENT_FILE_NAME_BY_KIND[kind];

/**
 * 코드에 붙일 PDF를 비공개 버킷에 저장합니다.
 *
 * @param file PDF인지 확인한 파일입니다.
 * @returns 코드에 적어 둘 파일 id입니다.
 */
export const storePdfAttachment = async (file: File): Promise<string> => {
  const id = crypto.randomUUID();
  await uploadStorageFile({
    bucketName: STORAGE_BUCKET.resume,
    contentType: 'application/pdf',
    errorPrefix: 'pdf-attachment',
    file,
    filePath: getAttachmentPath(id),
  });

  return id;
};

/**
 * 붙인 PDF가 저장소에 있는지 확인합니다.
 *
 * @param id 파일 id입니다.
 * @returns 있으면 true입니다.
 */
export const hasPdfAttachment = async (id: string): Promise<boolean> => {
  const { bucket, key } = locateAttachment(id);

  return (await bucket.head(key)) !== null;
};

/**
 * 붙인 PDF를 저장 창이 뜨는 응답으로 돌려줍니다.
 *
 * @param id 파일 id입니다.
 * @param kind 문서 종류입니다. 파일명을 정합니다.
 * @returns 파일이 없으면 null입니다.
 */
export const readPdfAttachmentResponse = async (
  id: string,
  kind: PdfFileKind,
): Promise<Response | null> => {
  const { bucket, key } = locateAttachment(id);
  const object = await bucket.get(key);

  return object && createFileResponse(object, { downloadFileName: getPdfAttachmentFileName(kind) });
};

/**
 * 더 이상 어느 코드에도 붙어 있지 않은 PDF를 지웁니다.
 *
 * @param ids 지울 파일 id입니다.
 */
export const removePdfAttachments = async (ids: readonly string[]): Promise<void> => {
  if (ids.length === 0) return;
  const locations = ids.map(locateAttachment);
  await locations[0].bucket.delete(locations.map(({ key }) => key));
};
