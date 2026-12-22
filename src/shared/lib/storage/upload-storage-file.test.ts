// @vitest-environment node

import { uploadStorageFile } from '@/shared/lib/storage/upload-storage-file';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

describe('uploadStorageFile', () => {
  afterEach(() => {
    clearTestFilesBuckets();
  });

  it('stores a public file in the public bucket and returns its files.chaen.work URL', async () => {
    const { filesPublic } = setTestFilesBuckets();

    const result = await uploadStorageFile({
      bucketName: 'article',
      contentType: 'application/pdf',
      errorPrefix: 'attachment-upload',
      file: new File(['binary'], 'demo.pdf', { type: 'application/pdf' }),
      filePath: 'attachments/데모 파일.pdf',
      includePublicUrl: true,
    });

    expect(result).toEqual({
      filePath: 'attachments/데모 파일.pdf',
      publicUrl: `https://files.chaen.work/article/attachments/${encodeURIComponent('데모 파일.pdf')}`,
    });
    const stored = filesPublic.read('article/attachments/데모 파일.pdf');
    expect(stored?.contentType).toBe('application/pdf');
    expect(new TextDecoder().decode(stored?.body)).toBe('binary');
  });

  it('keeps resume PDFs in the private bucket and resume editor media in the public bucket', async () => {
    const { filesPrivate, filesPublic } = setTestFilesBuckets();
    const file = new File(['x'], 'a', { type: 'application/pdf' });

    await uploadStorageFile({
      bucketName: 'resume',
      contentType: 'application/pdf',
      errorPrefix: 'pdf-file',
      file,
      filePath: 'pdf/resume.pdf',
    });
    const media = await uploadStorageFile({
      bucketName: 'resume',
      contentType: 'image/webp',
      errorPrefix: 'image-upload',
      file,
      filePath: 'images/photo.webp',
      includePublicUrl: true,
    });

    expect(filesPrivate.read('resume/pdf/resume.pdf')).toBeDefined();
    expect(filesPublic.read('resume/pdf/resume.pdf')).toBeUndefined();
    expect(filesPublic.read('resume/images/photo.webp')).toBeDefined();
    expect(media.publicUrl).toBe('https://files.chaen.work/resume/images/photo.webp');
  });

  it('refuses to promise a public URL for a private location, before storing anything', async () => {
    const { filesPrivate } = setTestFilesBuckets();

    await expect(
      uploadStorageFile({
        bucketName: 'resume',
        contentType: 'application/pdf',
        errorPrefix: 'pdf-file',
        file: new File(['x'], 'resume.pdf'),
        filePath: 'pdf/resume.pdf',
        includePublicUrl: true,
      }),
    ).rejects.toThrow('공개 주소가 없는 위치');
    expect(filesPrivate.read('resume/pdf/resume.pdf')).toBeUndefined();
  });

  it('wraps a storage failure with the caller prefix', async () => {
    const { filesPrivate } = setTestFilesBuckets();
    filesPrivate.bucket.put = async () => {
      throw new Error('quota exceeded');
    };

    await expect(
      uploadStorageFile({
        bucketName: 'resume',
        contentType: 'application/pdf',
        errorPrefix: 'pdf-file',
        file: new File(['binary'], 'resume.pdf', { type: 'application/pdf' }),
        filePath: 'pdf/resume.pdf',
      }),
    ).rejects.toThrow('[pdf-file] 파일 업로드 실패: quota exceeded');
  });
});
