// @vitest-environment node

import { uploadEditorVideoFile } from '@/entities/editor/api/upload-editor-video-file';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

const onlyKey = async (bucket: ReturnType<typeof setTestFilesBuckets>['filesPublic']) => {
  const [key] = (await bucket.bucket.list({ prefix: '' })).objects.map(({ key }) => key);
  return key!;
};

describe('uploadEditorVideoFile', () => {
  afterEach(() => {
    clearTestFilesBuckets();
  });

  it('stores an article video under videos/ and returns its public URL', async () => {
    const { filesPublic } = setTestFilesBuckets();

    const url = await uploadEditorVideoFile({
      contentType: 'article',
      file: new File(['binary'], 'demo.mp4', { type: 'video/mp4' }),
    });

    const key = await onlyKey(filesPublic);
    expect(key).toMatch(/^article\/videos\/.+\.mp4$/);
    expect(url).toBe(`https://files.chaen.work/${key}`);
    expect(filesPublic.read(key)?.contentType).toBe('video/mp4');
  });

  it('prefers the MIME type from the extension over file.type', async () => {
    const { filesPublic } = setTestFilesBuckets();

    await uploadEditorVideoFile({
      contentType: 'article',
      file: new File(['binary'], 'demo.webm', { type: 'video/mp4' }),
    });

    expect(filesPublic.read(await onlyKey(filesPublic))?.contentType).toBe('video/webm');
  });

  it('includes the cause when storing fails', async () => {
    const { filesPublic } = setTestFilesBuckets();
    filesPublic.bucket.put = async () => {
      throw new Error('Storage quota exceeded');
    };

    await expect(
      uploadEditorVideoFile({
        contentType: 'project',
        file: new File(['binary'], 'demo.mp4', { type: 'video/mp4' }),
      }),
    ).rejects.toThrow('[video-upload] 영상 업로드 실패: Storage quota exceeded');
  });
});
