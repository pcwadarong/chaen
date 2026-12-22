import { readJpegSize, toDisplayAspect } from '@/entities/hero-photo/lib/read-jpeg-size';

/**
 * 크기 표지(SOF0)만 있는 가장 작은 JPEG 머리를 만듭니다. EXIF 방향을 주면 APP1 조각을 앞에 넣습니다.
 */
const createJpegHeader = ({
  height,
  littleEndian = false,
  orientation,
  width,
}: {
  height: number;
  littleEndian?: boolean;
  orientation?: number;
  width: number;
}) => {
  const bytes: number[] = [0xff, 0xd8];
  const u16 = (value: number, little = false) =>
    little ? [value & 0xff, value >> 8] : [value >> 8, value & 0xff];
  const u32 = (value: number, little = false) =>
    little
      ? [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, value >>> 24]
      : [value >>> 24, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];

  if (orientation !== undefined) {
    const little = littleEndian;
    const tiff = [
      ...(little ? [0x49, 0x49] : [0x4d, 0x4d]),
      ...u16(42, little),
      ...u32(8, little),
      ...u16(1, little),
      ...u16(0x0112, little),
      ...u16(3, little),
      ...u32(1, little),
      ...u16(orientation, little),
      0,
      0,
      ...u32(0, little),
    ];
    const payload = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    bytes.push(0xff, 0xe1, ...u16(payload.length + 2), ...payload);
  }

  // 다른 조각(APP0)을 건너뛰는지도 함께 봅니다.
  bytes.push(0xff, 0xe0, ...u16(4), 0, 0);
  bytes.push(0xff, 0xc0, ...u16(11), 8, ...u16(height), ...u16(width), 1, 1, 0x11, 0);

  return new Uint8Array(bytes);
};

describe('readJpegSize', () => {
  it('크기 표지가 있으면, 가로세로 크기를 읽어야 한다', () => {
    expect(readJpegSize(createJpegHeader({ height: 1600, width: 2400 }))).toEqual({
      height: 1600,
      orientation: 1,
      width: 2400,
    });
  });

  it.each([false, true])(
    'EXIF에 방향이 적혀 있으면(little endian: %s), 방향을 함께 읽어야 한다',
    littleEndian => {
      expect(
        readJpegSize(createJpegHeader({ height: 3, littleEndian, orientation: 6, width: 4 })),
      ).toMatchObject({ orientation: 6 });
    },
  );

  it.each([
    ['JPEG가 아니면', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0])],
    ['크기 표지 전에 잘렸으면', createJpegHeader({ height: 1, width: 1 }).subarray(0, 10)],
  ])('%s, null을 돌려줘야 한다', (_label, bytes) => {
    expect(readJpegSize(bytes)).toBeNull();
  });
});

describe('toDisplayAspect', () => {
  it('눕혀 찍어 돌려 보이는 사진(방향 5~8)은 세운 비율로 계산해야 한다', () => {
    expect(toDisplayAspect({ height: 3, orientation: 1, width: 4 })).toBe(4 / 3);
    expect(toDisplayAspect({ height: 3, orientation: 6, width: 4 })).toBe(3 / 4);
  });
});
