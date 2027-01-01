const PDF_FILE_SIGNATURE = '%PDF-';

/**
 * multipart form-data에서 전달된 파일 객체가 PDF 업로드 처리에 필요한 형태인지 확인합니다.
 */
const isUploadFile = (value: FormDataEntryValue | null): value is File =>
  typeof value === 'object' &&
  value !== null &&
  'arrayBuffer' in value &&
  typeof value.arrayBuffer === 'function' &&
  'name' in value &&
  typeof value.name === 'string' &&
  'type' in value &&
  typeof value.type === 'string';

/**
 * 올린 요청에서 `file`을 꺼내고, 앞부분이 PDF인지 확인합니다. 브라우저가 적은 형식은 믿지 않습니다.
 *
 * @param request - 파일이 담긴 요청
 * @returns PDF가 아니거나 파일이 없으면 null
 */
export const readPdfUpload = async (request: Request): Promise<File | null> => {
  const file = (await request.formData()).get('file');
  if (!isUploadFile(file)) return null;

  try {
    const header = new TextDecoder('utf-8').decode(
      new Uint8Array(await file.arrayBuffer()).subarray(0, PDF_FILE_SIGNATURE.length),
    );

    return header === PDF_FILE_SIGNATURE ? file : null;
  } catch {
    return null;
  }
};
