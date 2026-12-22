/** EXIF 방향 값이 이 이상이면 사진을 90도 돌려 보여줍니다(5~8). */
const ROTATED_ORIENTATION = 5;

/**
 * EXIF(APP1) 조각에서 방향 값을 읽습니다. 읽지 못하면 돌리지 않은 것(1)으로 봅니다.
 *
 * @param view - 파일 전체를 보는 DataView
 * @param start - `Exif\0\0` 바로 뒤, TIFF 머리가 시작하는 위치
 * @param end - 이 조각이 끝나는 위치
 */
const readOrientation = (view: DataView, start: number, end: number): number => {
  if (start + 8 > end) return 1;

  const byteOrder = view.getUint16(start);
  if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) return 1;

  const little = byteOrder === 0x4949;
  const directory = start + view.getUint32(start + 4, little);
  if (directory + 2 > end) return 1;

  const count = view.getUint16(directory, little);
  for (let index = 0; index < count; index += 1) {
    const entry = directory + 2 + index * 12;
    if (entry + 12 > end) return 1;
    if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little);
  }

  return 1;
};

/** 크기가 적힌 SOF 표지입니다. C4(허프만 표), C8(예약), CC(산술 부호 표)는 아닙니다. */
const isFrameMarker = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

/**
 * JPEG 앞부분에서 가로세로 크기와 EXIF 방향을 읽습니다. 이미지를 풀지 않고 표지만 따라갑니다.
 *
 * @param bytes - 파일 앞부분. 크기 표지(SOF)까지 들어 있어야 합니다
 * @returns 크기와 방향. JPEG가 아니거나 크기 표지가 없으면 `null`
 */
export const readJpegSize = (
  bytes: Uint8Array,
): { height: number; orientation: number; width: number } | null => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 4 || view.getUint16(0) !== 0xffd8) return null;

  let orientation = 1;
  let offset = 2;

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;

    const marker = bytes[offset + 1];
    // 표지 앞에 채움 바이트(FF)가 더 붙을 수 있습니다.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }

    const length = view.getUint16(offset + 2);
    const segment = offset + 4;
    const end = offset + 2 + length;

    if (isFrameMarker(marker)) {
      if (segment + 5 > bytes.length) return null;

      return {
        height: view.getUint16(segment + 1),
        orientation,
        width: view.getUint16(segment + 3),
      };
    }

    const isExif =
      marker === 0xe1 &&
      end <= bytes.length &&
      String.fromCharCode(...bytes.subarray(segment, segment + 4)) === 'Exif';
    if (isExif) orientation = readOrientation(view, segment + 6, end);

    offset = end;
  }

  return null;
};

/**
 * 보이는 대로의 가로세로 비율입니다. 눕혀 찍어 EXIF로 돌리는 사진은 세운 크기로 셉니다.
 */
export const toDisplayAspect = ({
  height,
  orientation,
  width,
}: {
  height: number;
  orientation: number;
  width: number;
}) => (orientation >= ROTATED_ORIENTATION ? height / width : width / height);
