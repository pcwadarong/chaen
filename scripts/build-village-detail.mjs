/**
 * 마을에 입히는 질감 한 장을 만듭니다. Poly Haven(CC0)의 텍스처 여섯 개에서 결의 밝기와 요철만 꺼냅니다.
 *
 * 세로로 텍스처 여섯 개, 가로로 세 칸(노멀 x, 노멀 y, 밝기)입니다. 노멀과 밝기를 한 픽셀의 RGB에 섞으면
 * webp가 색을 뭉개면서 요철이 망가져서, 회색 그림으로 나란히 놓습니다.
 *
 * 쓰는 법: node scripts/build-village-detail.mjs public/textures/village_detail.v1.webp
 */
import sharp from 'sharp';

/** `tone`은 밝고 어두운 폭입니다. 흰 벽은 조금만 흔들려도 때가 탄 것처럼 보여 좁힙니다. 순서는 `create-detail.ts`의 `DETAIL_LAYERS`와 같아야 합니다. */
const SOURCES = [
  { name: 'leafy_grass', tone: 0.8 },
  { name: 'dirt_floor', tone: 0.8 },
  { name: 'sandstone_cracks', tone: 0.85 },
  { name: 'plastered_wall', tone: 0.35 },
  { name: 'wood_table_worn', tone: 1 },
  { name: 'roof_07', tone: 1 },
];
const SIZE = 512;
/** 흐리게 할 때 반대쪽을 이어 붙이는 폭입니다. 없으면 이어 붙인 자리에 줄이 생깁니다. */
const PAD = 120;

/** 텍스처 하나를 받아 정해진 크기로 줄입니다. */
const load = async (files, kind) => {
  const { url } = files[kind]['1k'].jpg;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);

  return sharp(Buffer.from(await response.arrayBuffer())).resize(SIZE, SIZE);
};

const [output] = process.argv.slice(2);
if (!output) throw new Error('저장할 자리를 적어 주세요.');

const sheet = Buffer.alloc(SIZE * 3 * SIZE * SOURCES.length);
await Promise.all(
  SOURCES.map(async ({ name, tone: strength }, layer) => {
    const response = await fetch(`https://api.polyhaven.com/files/${name}`, {
      headers: { 'User-Agent': 'texture-pack-script' },
    });
    const files = await response.json();
    const [normal, tone] = await Promise.all([
      load(files, 'nor_gl').then(image => image.removeAlpha().raw().toBuffer()),
      load(files, 'Diffuse').then(image => image.greyscale().raw().toBuffer()),
    ]);
    // 넓은 얼룩은 이어 붙인 티가 나서 빼고, 밝고 어두운 폭을 여섯 장 모두 비슷하게 맞춥니다.
    const raw = { channels: 1, height: SIZE, width: SIZE };
    const broad = await sharp(tone, { raw })
      .extend({ bottom: PAD, extendWith: 'repeat', left: PAD, right: PAD, top: PAD })
      .raw()
      .toBuffer({ resolveWithObject: true })
      .then(({ data, info }) =>
        sharp(data, { raw: info })
          .blur(PAD / 3)
          .extract({ height: SIZE, left: PAD, top: PAD, width: SIZE })
          .greyscale()
          .raw()
          .toBuffer(),
      );
    const fine = Float32Array.from(tone, (value, index) => value - broad[index]);
    const spread = Math.sqrt(fine.reduce((sum, value) => sum + value ** 2, 0) / fine.length);
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const from = y * SIZE + x;
        const to = (layer * SIZE + y) * SIZE * 3 + x;
        sheet[to] = normal[from * 3];
        sheet[to + SIZE] = normal[from * 3 + 1];
        sheet[to + SIZE * 2] = Math.min(
          255,
          Math.max(0, 128 + (fine[from] / spread) * 40 * strength),
        );
      }
    }
  }),
);

const { size } = await sharp(sheet, {
  raw: { channels: 1, height: SIZE * SOURCES.length, width: SIZE * 3 },
})
  .webp({ effort: 6, quality: 40 })
  .toFile(output);
process.stdout.write(`${output}: ${Math.round(size / 1024)}KB\n`);
