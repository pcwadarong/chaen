/* @vitest-environment node */

import {
  createPhotoUploadTargets,
  deletePhotoFiles,
  downloadPhotoFile,
  hasPhotoFile,
  isUploadablePhotoPath,
  uploadPhotoFile,
} from '@/entities/hero-photo/api/manage-photo-files';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

vi.mock('server-only', () => ({}));

describe('manage-photo-files', () => {
  afterEach(() => clearTestFilesBuckets());

  it('올릴 사진 이름은 겹치지 않고, 그 모양만 브라우저가 올릴 수 있어야 한다', () => {
    const [first, second] = createPhotoUploadTargets(2);

    expect(first.path).not.toBe(second.path);
    expect(isUploadablePhotoPath(first.path)).toBe(true);
    expect(isUploadablePhotoPath('../gallery/state/1.json')).toBe(false);
    expect(isUploadablePhotoPath('thumbs/a-photo.jpg')).toBe(false);
  });

  it('사진은 공개 버킷의 photo 폴더에 올리고 읽고 지워야 한다', async () => {
    const { filesPrivate, filesPublic } = setTestFilesBuckets();

    await uploadPhotoFile('a.jpg', new Blob(['jpg'], { type: 'image/jpeg' }));
    expect(filesPublic.read('photo/a.jpg')?.contentType).toBe('image/jpeg');
    expect(filesPrivate.read('photo/a.jpg')).toBeUndefined();
    expect(await hasPhotoFile('a.jpg')).toBe(true);
    expect(await (await downloadPhotoFile('a.jpg')).text()).toBe('jpg');

    await deletePhotoFiles(['a.jpg']);
    expect(await hasPhotoFile('a.jpg')).toBe(false);
    await expect(downloadPhotoFile('a.jpg')).rejects.toThrow('사진 조회 실패');
  });
});
