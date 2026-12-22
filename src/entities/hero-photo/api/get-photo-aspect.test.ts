/* @vitest-environment node */

vi.mock('server-only', () => ({}));

/** 2400×1600 JPEG 머리입니다(SOF0만). */
const JPEG_3_2 = new Uint8Array([
  0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x06, 0x40, 0x09, 0x60, 0x01, 0x01, 0x11, 0x00,
]);

describe('getPhotoAspect', () => {
  beforeEach(() => vi.resetModules());

  /**
   * 공개 버킷에 사진을 넣고, 같은 모듈 판에서 비율 함수를 불러옵니다.
   */
  const load = async (files: Record<string, Uint8Array<ArrayBuffer> | string>) => {
    const { setTestFilesBuckets } = await import('@/shared/lib/test/test-files-bucket');
    const { filesPublic } = setTestFilesBuckets();
    Object.entries(files).forEach(([key, body]) => filesPublic.put(key, body, 'image/jpeg'));
    const get = vi.spyOn(filesPublic.bucket, 'get');
    const { getPhotoAspect } = await import('@/entities/hero-photo/api/get-photo-aspect');

    return { get, getPhotoAspect };
  };

  it('사진 앞부분만 읽어 비율을 재고, 같은 사진은 다시 읽지 않아야 한다', async () => {
    const { get, getPhotoAspect } = await load({ 'photo/a.jpg': JPEG_3_2 });

    expect(await getPhotoAspect('a.jpg')).toBe(1.5);
    expect(await getPhotoAspect('a.jpg')).toBe(1.5);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('photo/a.jpg', { range: { length: 262_144, offset: 0 } });
  });

  it('크기를 읽지 못하면, 흔한 비율을 쓰고 다음에 다시 재야 한다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { get, getPhotoAspect } = await load({ 'photo/b.jpg': 'not a jpeg' });

    expect(await getPhotoAspect('b.jpg')).toBe(3 / 2);
    await getPhotoAspect('b.jpg');
    expect(get).toHaveBeenCalledTimes(2);
  });
});
