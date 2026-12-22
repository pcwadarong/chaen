// @vitest-environment node

import { uploadEditorAttachmentFile } from '@/entities/editor/api/upload-editor-attachment-file';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

describe('uploadEditorAttachmentFile', () => {
  afterEach(() => {
    clearTestFilesBuckets();
  });

  it.each(['article', 'resume'] as const)(
    'stores a %s attachment under attachments/ in the public bucket and returns its metadata',
    async contentType => {
      const { filesPublic } = setTestFilesBuckets();
      const file = new File(['binary'], 'resume.pdf', { type: 'application/pdf' });

      const result = await uploadEditorAttachmentFile({ contentType, file });

      const [key] = (await filesPublic.bucket.list({ prefix: '' })).objects.map(({ key }) => key);
      expect(key).toMatch(new RegExp(`^${contentType}/attachments/.+\\.pdf$`));
      expect(filesPublic.read(key!)?.contentType).toBe('application/pdf');
      expect(result).toEqual({
        contentType: 'application/pdf',
        fileName: 'resume.pdf',
        fileSize: 6,
        url: `https://files.chaen.work/${key}`,
      });
    },
  );

  it('includes the cause when storing fails', async () => {
    const { filesPublic } = setTestFilesBuckets();
    filesPublic.bucket.put = async () => {
      throw new Error('Storage quota exceeded');
    };

    await expect(
      uploadEditorAttachmentFile({
        contentType: 'article',
        file: new File(['binary'], 'large-file.pdf', { type: 'application/pdf' }),
      }),
    ).rejects.toThrow('[attachment-upload] 파일 업로드 실패: Storage quota exceeded');
  });
});
