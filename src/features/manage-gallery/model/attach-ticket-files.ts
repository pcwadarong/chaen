import type { TicketDocuments } from '@/entities/gallery/model/schema';
import { uploadTicketAttachment } from '@/features/manage-gallery/api/upload-ticket-attachment';

/** 코드 창에서 골랐지만 아직 올리지 않은 파일입니다. */
export type TicketFiles = Partial<Record<keyof TicketDocuments, File>>;

/**
 * 고른 파일을 올리고, 코드에 저장할 문서 설정으로 바꿉니다.
 *
 * @param documents 창에서 정한 문서 설정입니다. `null`이면 문서를 주지 않으므로 올리지 않습니다.
 * @param files 새로 고른 파일입니다.
 * @returns 올린 파일이 적힌 문서 설정입니다.
 */
export const attachTicketFiles = async (
  documents: TicketDocuments | null,
  files: TicketFiles,
): Promise<TicketDocuments | null> => {
  if (!documents) return null;
  const [resume, portfolio] = await Promise.all([
    files.resume ? uploadTicketAttachment(files.resume) : documents.resume,
    files.portfolio ? uploadTicketAttachment(files.portfolio) : documents.portfolio,
  ]);

  return { portfolio, resume };
};
