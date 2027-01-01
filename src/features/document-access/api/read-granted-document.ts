import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import { readPdfAttachmentResponse } from '@/entities/pdf-file/api/pdf-attachment';
import { readPdfFileResponse } from '@/entities/pdf-file/api/read-pdf-file';
import { getPdfFileAssetStorageConfig } from '@/entities/pdf-file/model/config';
import type { PdfFileAssetKey, PdfFileKind } from '@/entities/pdf-file/model/types';
import { resolveGrantedDocuments } from '@/features/document-access/model/resolve-granted-documents';

import 'server-only';

/**
 * 종류만 적힌 주소로 온 요청에 문서를 돌려줍니다. 코드에 붙인 파일이 있으면 그 파일을 줍니다.
 *
 * @param kind 문서 종류입니다.
 * @returns 권한이나 파일이 없으면 null입니다.
 */
export const readGrantedDocument = async (kind: PdfFileKind): Promise<Response | null> => {
  const granted = resolveGrantedDocuments(await getGalleryVisitor());
  if (!granted) return null;
  const attachment = granted[kind];

  return attachment
    ? readPdfAttachmentResponse(attachment.id, kind)
    : readPdfFileResponse({ kind });
};

/**
 * 기본 파일 하나를 돌려줍니다. 다른 파일을 받기로 한 코드에는 기본 파일을 주지 않습니다.
 * 관리자는 업로드한 기본 파일을 확인해야 해서, 어떤 코드를 열었든 받을 수 있습니다.
 *
 * @param assetKey 기본 파일 이름입니다.
 * @returns 권한이나 파일이 없으면 null입니다.
 */
export const readGrantedDefaultDocument = async (
  assetKey: PdfFileAssetKey,
): Promise<Response | null> => {
  const visitor = await getGalleryVisitor();
  if (!visitor.isAdmin) {
    const granted = resolveGrantedDocuments(visitor);
    if (!granted || granted[getPdfFileAssetStorageConfig(assetKey).kind]) return null;
  }

  return readPdfFileResponse({ assetKey });
};
