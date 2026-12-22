// @vitest-environment node

import { uploadEditorImageFile } from '@/entities/editor/api/upload-editor-image-file';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

const storedKeys = async (bucket: ReturnType<typeof setTestFilesBuckets>['filesPublic']) =>
  (await bucket.bucket.list({ prefix: '' })).objects.map(({ key }) => key);

describe('uploadEditorImageFile', () => {
  afterEach(() => {
    clearTestFilesBuckets();
  });

  it.each([
    { contentType: 'project', directory: 'thumbnails', imageKind: 'thumbnail' },
    { contentType: 'article', directory: 'images', imageKind: 'content' },
    { contentType: 'resume', directory: 'images', imageKind: 'content' },
  ] as const)(
    'stores a $contentType $imageKind image in the public bucket and returns its public URL',
    async ({ contentType, directory, imageKind }) => {
      const { filesPrivate, filesPublic } = setTestFilesBuckets();
      const file = new File(['binary'], 'thumb.png', { type: 'image/png' });

      const url = await uploadEditorImageFile({ contentType, file, imageKind });

      const [key] = await storedKeys(filesPublic);
      expect(key).toMatch(new RegExp(`^${contentType}/${directory}/.+\\.png$`));
      expect(url).toBe(`https://files.chaen.work/${key}`);
      expect(filesPublic.read(key!)?.contentType).toBe('image/png');
      expect(await storedKeys(filesPrivate)).toEqual([]);
    },
  );
});
