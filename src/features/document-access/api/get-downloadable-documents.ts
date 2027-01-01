import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import type { TicketAttachment } from '@/entities/gallery/model/schema';
import { getPdfFileDownloadOptions } from '@/entities/pdf-file/api/get-pdf-file-download-options';
import { getPdfAttachmentFileName, hasPdfAttachment } from '@/entities/pdf-file/api/pdf-attachment';
import { buildPdfFileDownloadPath } from '@/entities/pdf-file/model/download-path';
import type { PdfFileKind } from '@/entities/pdf-file/model/types';
import { resolveGrantedDocuments } from '@/features/document-access/model/resolve-granted-documents';
import type {
  DocumentFile,
  DocumentSource,
  DownloadableDocument,
} from '@/features/document-access/model/types';

import 'server-only';

const DOCUMENT_KINDS: readonly PdfFileKind[] = ['resume', 'portfolio'];

/**
 * 한 종류의 문서에서 지금 받을 수 있는 파일을 모읍니다.
 * 코드에 붙인 파일이 사라졌어도 기본 파일로 바꾸지 않습니다. 그 사람에게 줄 파일이 아닙니다.
 */
const listFiles = async (
  kind: PdfFileKind,
  attachment: TicketAttachment | null,
  source: DocumentSource,
): Promise<DocumentFile[]> => {
  if (attachment) {
    const isReady = await hasPdfAttachment(attachment.id).catch(() => false);

    return isReady
      ? [
          {
            fileName: getPdfAttachmentFileName(kind),
            href: buildPdfFileDownloadPath(kind),
            locale: null,
          },
        ]
      : [];
  }

  const options = await getPdfFileDownloadOptions(kind, { source: source ?? undefined });

  return options.flatMap(({ fileName, href, locale }) =>
    href ? [{ fileName, href, locale }] : [],
  );
};

/**
 * 현재 방문자가 받을 수 있는 이력서와 포트폴리오를 읽습니다.
 *
 * @param source 받기 버튼이 있는 화면입니다.
 * @returns 권한이 없으면 빈 목록입니다. 문서가 있다는 사실도 알리지 않습니다.
 */
export const getDownloadableDocuments = async (
  source: DocumentSource,
): Promise<DownloadableDocument[]> => {
  const granted = resolveGrantedDocuments(await getGalleryVisitor());
  if (!granted) return [];

  const documents = await Promise.all(
    DOCUMENT_KINDS.map(async kind => ({
      files: await listFiles(kind, granted[kind], source),
      kind,
    })),
  );

  return documents.filter(({ files }) => files.length > 0);
};
