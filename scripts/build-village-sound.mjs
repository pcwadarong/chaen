/**
 * 마을의 소리를 만듭니다. 받은 음원을 부드럽게 깎고, 음량을 맞춰 `public/sounds`에 씁니다.
 *
 * 음원은 모두 CC0이고, 출처는 `public/sounds/CREDITS.txt`에 있습니다. 폴더 하나에 아래처럼 풀어 둡니다.
 *   kenney/Audio/footstep_grass_000.ogg   Kenney의 Impact Sounds
 *   fant/Fantozzi-footsteps/ogg/…         Fantozzi's Footsteps
 *   water/splash_01.ogg                   40 CC0 water / splash / slime SFX
 *   raw/861369.mp3                        Freesound 번호로 저장한 녹음(861369, 723913, 231536, 522299)
 *
 * 쓰는 법: node scripts/build-village-sound.mjs <음원 폴더>   (ffmpeg가 있어야 합니다)
 * 내용을 바꾸면 파일 이름의 `.vN`을 올립니다.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const source = process.argv[2];
if (!source) throw new Error('음원 폴더를 적어 주세요');
const OUT = 'public/sounds';
const temp = mkdtempSync(path.join(tmpdir(), 'village-sound-'));

const ffmpeg = args => {
  const { status, stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], {
    encoding: 'utf8',
  });
  if (status !== 0) throw new Error(stderr.slice(-800));

  return stderr;
};

/**
 * 발소리입니다. 차례와 길이는 `village-sound.ts`의 `CLIPS`와 같아야 합니다.
 * `layers`가 있으면 여러 소리를 겹쳐 한 발로 만듭니다. 겹치는 크기는 `level`(dB)입니다.
 * `soften`은 고음을 깎는 주파수(Hz), `swell`은 소리가 부풀어 오르는 시간(초), `energy`는 맞출 크기(dB)입니다.
 */
const step = { energy: -39, length: 0.24, soften: 1500, swell: 0.01 };
const five = name =>
  Array.from({ length: 5 }, (_, index) => ({
    file: `kenney/Audio/footstep_${name}_00${index}.ogg`,
  }));
/** 발이 닿는 둥근 소리입니다. `tone`은 높이(배)입니다. */
const thud = (index, tone, soften) => ({
  file: `kenney/Audio/impactSoft_medium_00${index}.ogg`,
  filter: `asetrate=${44100 * tone},aresample=44100,highpass=f=70,lowpass=f=${soften}`,
});
const AIRY = 'lowpass=f=5000:p=1';
const BANKS = [
  {
    // 풀잎 스치는 소리는 고음과 여운이 있어야 풀로 들립니다. 깎으면 종이를 치는 소리가 됩니다.
    clips: ['L1', 'R1', 'L2', 'R2', 'L3'].map((take, index) => ({
      layers: [
        { file: `kenney/Audio/footstep_grass_00${index}.ogg`, filter: `highpass=f=250,${AIRY}` },
        {
          fade: 0.3,
          file: `fant/Fantozzi-footsteps/ogg/Fantozzi-Sand${take}.ogg`,
          filter: `highpass=f=90,${AIRY}`,
          level: -2,
        },
        { ...thud(index, 1.25, 500), fade: 0.2, level: -7 },
      ],
    })),
    energy: -40,
    length: 0.5,
    swell: 0.012,
  },
  {
    ...step,
    clips: five('concrete').map(({ file }, index) => ({
      layers: [
        { file, filter: 'highpass=f=70,lowpass=f=800,lowpass=f=1280', level: -5 },
        thud(index, 1.7, 800),
      ],
    })),
  },
  { ...step, clips: five('wood') },
  {
    // 물을 걷는 녹음에서 발이 잠기는 순간만 자릅니다.
    clips: [0.88, 1.42, 2.4, 3.55, 4.75].map(from => ({
      cut: [from, 0.42],
      file: 'raw/861369.mp3',
    })),
    energy: -42,
    length: 0.4,
    soften: 1800,
    swell: 0.03,
  },
  {
    clips: ['01', '04', '07'].map(name => ({ file: `water/splash_${name}.ogg` })),
    energy: -42,
    length: 0.7,
    soften: 2200,
    swell: 0.02,
  },
];
/** 여러 소리가 겹쳐도 깨지지 않게 남겨 두는 여유(dB)입니다. */
const CEILING = -3;

/** 소리의 평균 크기와 가장 큰 순간(dB)을 잽니다. */
const measure = file => {
  const report = ffmpeg(['-i', file, '-af', 'volumedetect', '-f', 'null', '-']);

  return ['mean', 'max'].map(name =>
    Number(new RegExp(`${name}_volume: ([-\\d.]+)`).exec(report)[1]),
  );
};

/** 소리 하나를 다듬어 파일로 쓰고 경로를 돌려줍니다. 파일마다 길이가 달라, 자리를 똑같이 채웁니다. */
const shape = ({ cut, fade, file, filter, length, name, swell }) => {
  const shaped = path.join(temp, `${name}.wav`);
  ffmpeg([
    ...(cut ? ['-ss', `${cut[0]}`, '-t', `${cut[1]}`] : []),
    ...['-i', path.join(source, file), '-ac', '1', '-af'],
    [
      ...(cut ? ['afade=t=in:d=0.02', 'afade=t=out:st=0.27:d=0.15'] : []),
      `aresample=44100,${filter},asetpts=N/SR/TB`,
      `afade=t=in:d=${swell}:curve=hsin`,
      `afade=t=out:st=${fade * 0.35}:d=${fade * 0.65}:curve=hsin`,
      `apad=whole_dur=${length},atrim=0:${length}`,
    ].join(','),
    shaped,
  ]);

  return shaped;
};

/** 여러 소리를 정한 크기로 겹쳐 파일로 쓰고 경로를 돌려줍니다. */
const stack = ({ layers, length, name, swell }) => {
  const mixed = path.join(temp, `${name}.wav`);
  const shaped = layers.map(({ fade = length, level = 0, ...layer }, index) => {
    const file = shape({ ...layer, fade, length, name: `${name}-${index}`, swell });

    return { file, volume: level - 30 - measure(file)[0] };
  });
  ffmpeg([
    ...shaped.flatMap(({ file }) => ['-i', file]),
    '-filter_complex',
    `${shaped.map(({ volume }, index) => `[${index}]volume=${volume.toFixed(2)}dB[l${index}]`).join(';')};` +
      `${shaped.map((_, index) => `[l${index}]`).join('')}amix=inputs=${shaped.length}:normalize=0[out]`,
    ...['-map', '[out]', mixed],
  ]);

  return mixed;
};

const clips = BANKS.flatMap(({ clips: takes, energy, length, soften, swell }, bank) =>
  takes.map(({ layers, ...take }, index) => {
    const name = `${bank}-${index}`;
    const filter = `highpass=f=70,lowpass=f=${soften},lowpass=f=${soften * 1.6}`;
    const sound = layers
      ? stack({ layers, length, name, swell })
      : shape({ ...take, fade: length, filter, length, name, swell });
    const [mean, peak] = measure(sound);
    const gain = Math.min(energy - (mean + 10 * Math.log10(length)), CEILING - peak) + 2;

    return { gain, sound };
  }),
);
// 압축하면 앞에 빈 소리가 붙어 발과 어긋나므로, 짧은 발소리는 WAV로 둡니다. 풀잎 소리의 고음까지 담으려면 24kHz가 필요합니다.
ffmpeg([
  ...clips.flatMap(({ sound }) => ['-i', sound]),
  '-filter_complex',
  `${clips.map(({ gain }, index) => `[${index}]volume=${gain.toFixed(2)}dB[c${index}]`).join(';')};${clips
    .map((_, index) => `[c${index}]`)
    .join('')}concat=n=${clips.length}:v=0:a=1[out]`,
  ...['-map', '[out]', '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', '-map_metadata', '-1'],
  ...['-bitexact', `${OUT}/village_steps.v3.wav`],
]);

/** 앞뒤가 이어지게 겹치는 시간과, 압축으로 붙는 빈 소리를 피해 앞뒤에 더 두는 시간(초)입니다. */
const BLEND = 1.5;
/** `village-sound.ts`의 `LOOP_MARGIN`과 같아야 합니다. */
const MARGIN = 0.2;
const LOOPS = [
  { channels: 2, file: '723913', filter: 'highpass=f=180,volume=-22dB', name: 'birds', until: 27 },
  { channels: 1, file: '231536', filter: 'highpass=f=180,volume=-20dB', name: 'creek', until: 24 },
  // 녹음에 섞인 낮은 웅웅거림을 귀뚜라미 소리 밑에서 끊습니다.
  {
    channels: 1,
    file: '522299',
    filter: 'highpass=f=1200,highpass=f=1200,volume=8dB',
    name: 'crickets',
    until: 24,
  },
];
LOOPS.forEach(({ channels, file, filter, name, until }) => {
  const loop = path.join(temp, `${name}.wav`);
  const length = until - BLEND;
  ffmpeg([
    ...['-i', path.join(source, `raw/${file}.mp3`), '-filter_complex'],
    `[0]aresample=44100,${filter},asplit[a][b];[a]atrim=${BLEND}:${until},asetpts=PTS-STARTPTS[body];` +
      `[b]atrim=0:${BLEND},asetpts=PTS-STARTPTS[head];[body][head]acrossfade=d=${BLEND}:c1=qsin:c2=qsin[out]`,
    ...['-map', '[out]', '-ac', `${channels}`, loop],
  ]);
  ffmpeg([
    ...['-i', loop, '-filter_complex'],
    `[0]asplit=3[a][b][c];[a]atrim=start=${length - MARGIN},asetpts=PTS-STARTPTS[x];` +
      `[c]atrim=0:${MARGIN},asetpts=PTS-STARTPTS[z];[x][b][z]concat=n=3:v=0:a=1[out]`,
    ...['-map', '[out]', '-b:a', channels === 2 ? '80k' : '64k', '-map_metadata', '-1'],
    `${OUT}/village_${name}.v1.mp3`,
  ]);
});

rmSync(temp, { recursive: true });
