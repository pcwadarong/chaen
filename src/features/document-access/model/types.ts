import type {
  PdfFileAssetLocale,
  PdfFileDownloadSource,
  PdfFileKind,
} from '@/entities/pdf-file/model/types';

/** 받을 수 있는 파일 하나입니다. 코드에 붙인 파일은 언어를 나누지 않아 `locale`이 `null`입니다. */
export type DocumentFile = {
  fileName: string;
  href: string;
  locale: PdfFileAssetLocale | null;
};

/** 지금 받을 수 있는 문서입니다. 받을 파일이 없는 종류는 목록에 아예 없습니다. */
export type DownloadableDocument = {
  files: DocumentFile[];
  kind: PdfFileKind;
};

/** 기록에 남길 화면입니다. 사무실 서랍은 DB가 받는 값에 없어 비워 둡니다. */
export type DocumentSource = PdfFileDownloadSource | null;
