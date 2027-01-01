import type { TicketAttachment } from '@/entities/gallery/model/schema';

/** 저장에 실패해 다시 누르면 이미 올린 파일을 씁니다. 다시 올리면 쓰지 않는 파일이 저장소에 쌓입니다. */
const uploadedFiles = new WeakMap<File, TicketAttachment>();

/**
 * 코드에 붙일 PDF를 비공개 저장소에 올립니다.
 *
 * @param file 관리자가 고른 파일입니다.
 * @returns 코드에 적을 파일 id와 이름입니다.
 * @throws 올리지 못하면 관리자에게 보여줄 문구가 담긴 오류입니다.
 */
export const uploadTicketAttachment = async (file: File): Promise<TicketAttachment> => {
  const uploaded = uploadedFiles.get(file);
  if (uploaded) return uploaded;

  const body = new FormData();
  body.set('file', file);
  const response = await fetch('/api/pdf/attachments', { body, method: 'POST' });
  const result = (await response.json().catch(() => null)) as {
    error?: string;
    id?: string;
  } | null;
  if (!response.ok || !result?.id) throw new Error(result?.error ?? '파일을 올리지 못했어요');

  const attachment = { id: result.id, name: file.name.slice(0, 200) };
  uploadedFiles.set(file, attachment);

  return attachment;
};
