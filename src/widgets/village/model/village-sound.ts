import type { DayTime } from '@/entities/scene/model/day-time';
import type { Footing } from '@/widgets/village/model/village-footing';

const STEPS_URL = '/sounds/village_steps.v3.wav';
const CREEK_URL = '/sounds/village_creek.v1.mp3';
const BIRDS_URL = '/sounds/village_birds.v1.mp3';
const CRICKETS_URL = '/sounds/village_crickets.v1.mp3';

/** 한 파일에 이어 붙인 발소리입니다. 차례와 길이(초)는 `scripts/build-village-sound.mjs`의 `BANKS`와 같아야 합니다. */
const CLIPS = [
  { count: 5, length: 0.5, name: 'grass' },
  { count: 5, length: 0.24, name: 'stone' },
  { count: 5, length: 0.24, name: 'wood' },
  { count: 5, length: 0.4, name: 'water' },
  { count: 3, length: 0.7, name: 'splash' },
] as const satisfies readonly { count: number; length: number; name: Footing | 'splash' }[];
type ClipName = (typeof CLIPS)[number]['name'];

/** 이어 도는 소리의 앞뒤에 더 둔 시간(초)입니다. 빌드 스크립트의 `MARGIN`과 같아야 합니다. */
const LOOP_MARGIN = 0.2;
/** village_birds.v1에서 바탕 소리를 넘는 지점과 큰 울음의 상위 5% 부근을 잰 실효값입니다. */
const BIRD_RMS = { quiet: 0.001, loud: 0.015 } as const;
/** 같은 소리가 되풀이되는 티가 나지 않게 흔드는 폭입니다. 높이는 반음, 크기는 dB입니다. */
const VARY = { pitch: 0.6, volume: 1 } as const;
/** 뛰거나 내려앉을 때 더하는 크기(dB)입니다. */
const LOUDER = { landing: 3, running: 1 } as const;
/** 켜고 끌 때 소리가 툭 끊기지 않게 하는 시간(초)입니다. */
const FADE = 0.08;
/** 시냇물이 가장 크게 들리는 거리와 가장 작아지는 거리(m), 그때 남는 크기입니다. */
const CREEK = { far: 16, near: 3, rest: 0.35 } as const;

const toGain = (decibels: number) => 10 ** (decibels / 20);

/** 발소리 하나가 파일에서 시작하는 자리와 길이(초)입니다. */
export const findClip = (name: ClipName, take: number) => {
  let from = 0;
  for (const clip of CLIPS) {
    if (clip.name === name) return { from: from + clip.length * take, length: clip.length };
    from += clip.count * clip.length;
  }
  throw new Error(`없는 발소리입니다: ${name}`);
};

/** 강 가운데에서 떨어진 거리(m)에 맞는 시냇물의 크기(0~1)입니다. */
export const creekLoudness = (distance: number) => {
  const away = Math.min(1, Math.max(0, (distance - CREEK.near) / (CREEK.far - CREEK.near)));

  return 1 - (1 - CREEK.rest) * away;
};

/** 켰을 때만 있는 재생 장치입니다. */
type Player = {
  clips: AudioBuffer | null;
  context: AudioContext;
  creek: GainNode;
  /** 받지 못한 파일이 있는지입니다. 다음에 켤 때 처음부터 다시 만듭니다. */
  hasFailed: boolean;
  /** 새나 귀뚜라미입니다. 때가 바뀌면 바꿔 끼웁니다. */
  life: { source: AudioBufferSourceNode | null; startedAt: number; url: string } | null;
  master: GainNode;
};

/**
 * 마을의 소리입니다. 꺼진 채로 시작하고, 켜기 전에는 파일도 받지 않습니다.
 *
 * @returns 켜고 끄는 `setOn`, 마을이 보이는지 알리는 `setPresent`, 발소리를 내는 `step`과 `land`입니다.
 */
export const createVillageSound = () => {
  let player: Player | null = null;
  let isOn = false;
  let isPresent = false;
  let lifeUrl = BIRDS_URL;
  let creekLevel = CREEK.rest as number;
  let suspendTimer: ReturnType<typeof setTimeout> | undefined;
  const lastTakes = new Map<ClipName, number>();

  const load = async (context: AudioContext, url: string) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);

    return context.decodeAudioData(await response.arrayBuffer());
  };

  /** 끝과 처음이 이어지는 소리를 계속 틉니다. */
  const loop = async (context: AudioContext, url: string, output: AudioNode) => {
    const source = new AudioBufferSourceNode(context, { buffer: await load(context, url) });
    source.loop = true;
    source.loopStart = LOOP_MARGIN;
    source.loopEnd = (source.buffer?.duration ?? 0) - LOOP_MARGIN;
    source.connect(output);
    source.start(0, LOOP_MARGIN);

    return source;
  };

  /** 지금 때에 맞는 새나 귀뚜라미를 틉니다. */
  const tuneLife = (current: Player) => {
    if (current.life?.url === lifeUrl) return;
    current.life?.source?.stop();
    const life: NonNullable<Player['life']> = { source: null, startedAt: 0, url: lifeUrl };
    current.life = life;
    loop(current.context, life.url, current.master).then(
      source => {
        life.source = source;
        life.startedAt = current.context.currentTime;
        // 받는 사이에 때가 바뀌었으면 틀지 않습니다.
        if (current.life !== life) source.stop();
      },
      () => {
        current.hasFailed = true;
      },
    );
  };

  const createPlayer = (): Player => {
    const context = new AudioContext();
    const master = new GainNode(context, { gain: 0 });
    master.connect(context.destination);
    const creek = new GainNode(context, { gain: creekLevel });
    creek.connect(master);
    const created: Player = {
      clips: null,
      context,
      creek,
      hasFailed: false,
      life: null,
      master,
    };
    // 못 받은 소리만 빼고 냅니다.
    const fail = () => {
      created.hasFailed = true;
    };
    load(context, STEPS_URL).then(clips => {
      created.clips = clips;
    }, fail);
    loop(context, CREEK_URL, creek).catch(fail);

    return created;
  };

  /** 켜져 있고 마을이 보일 때만 소리를 냅니다. 아니면 장치까지 재워 배터리를 아낍니다. */
  const sync = () => {
    if (!player) return;
    const { context, master } = player;
    clearTimeout(suspendTimer);
    const isPlaying = isOn && isPresent;
    if (isPlaying) {
      tuneLife(player);
      // 브라우저가 막으면 조용히 둡니다. 버튼을 다시 누르면 풀립니다.
      context.resume().catch(() => undefined);
    } else {
      suspendTimer = setTimeout(() => void context.suspend().catch(() => undefined), FADE * 5000);
    }
    master.gain.setTargetAtTime(isPlaying ? 1 : 0, context.currentTime, FADE);
  };

  const play = (name: ClipName, decibels: number) => {
    if (!player?.clips || !isOn || !isPresent || player.context.state !== 'running') return;
    const { clips, context, master } = player;
    const count = CLIPS.find(clip => clip.name === name)?.count ?? 1;
    // 바로 앞의 것을 빼고 고릅니다.
    const last = lastTakes.get(name);
    const pick = Math.floor(Math.random() * (last === undefined ? count : count - 1));
    const take = last !== undefined && pick >= last ? pick + 1 : pick;
    lastTakes.set(name, take);

    const { from, length } = findClip(name, take);
    const wobble = () => Math.random() * 2 - 1;
    const source = new AudioBufferSourceNode(context, {
      buffer: clips,
      playbackRate: 2 ** ((wobble() * VARY.pitch) / 12),
    });
    const gain = new GainNode(context, { gain: toGain(decibels + wobble() * VARY.volume) });
    source.connect(gain).connect(master);
    source.start(0, from, length);
  };

  return {
    /**
     * 새소리가 재생 중이면 부리를 벌릴 정도(0~1), 들리지 않는 상태면 null을 돌려줍니다.
     * 앞뒤 여유를 뺀 반복 위치에서 직전 40ms를 네 샘플마다 한 번씩 읽어 짧은 울음을 구분합니다.
     */
    birdLevel: (): number | null => {
      if (!isOn || !isPresent || player?.context.state !== 'running') return null;
      const { context, life } = player;
      if (life?.url !== BIRDS_URL || !life.source?.buffer) return null;

      const { buffer, loopEnd, loopStart } = life.source;
      const time = loopStart + ((context.currentTime - life.startedAt) % (loopEnd - loopStart));
      const samples = buffer.getChannelData(0);
      const end = Math.round(time * buffer.sampleRate);
      const count = Math.round((0.04 * buffer.sampleRate) / 4);
      let energy = 0;
      for (let i = end - count * 4; i < end; i += 4) energy += samples[i] * samples[i];
      const rms = Math.sqrt(energy / count);
      return Math.min(1, Math.max(0, (rms - BIRD_RMS.quiet) / (BIRD_RMS.loud - BIRD_RMS.quiet)));
    },

    /** 켜져 있는지입니다. 다른 페이지에 다녀와도 그대로입니다. */
    isOn: () => isOn,

    /** 뛰어내려 두 발이 닿은 소리입니다. */
    land: (footing: Footing) =>
      footing === 'water' ? play('splash', 0) : play(footing, LOUDER.landing),

    /** 강 가운데까지의 거리(m)를 알립니다. 가까울수록 시냇물이 크게 들립니다. */
    setCreekDistance: (distance: number) => {
      creekLevel = creekLoudness(distance);
      player?.creek.gain.setTargetAtTime(creekLevel, player.context.currentTime, 0.3);
    },

    /** 켜거나 끕니다. 브라우저가 소리를 허락하도록, 누른 자리에서 바로 불러야 합니다. */
    setOn: (next: boolean) => {
      isOn = next;
      if (isOn && player?.hasFailed) {
        void player.context.close();
        player = null;
      }
      if (isOn) player ??= createPlayer();
      sync();
    },

    /** 마을이 화면에 보이는지 알립니다. 탭을 떠나거나 다른 페이지로 가면 멈춥니다. */
    setPresent: (next: boolean) => {
      isPresent = next;
      sync();
    },

    /** 하루 중의 때를 알립니다. 밤에는 새 대신 귀뚜라미가 웁니다. */
    setTime: (time: DayTime) => {
      lifeUrl = time === 'evening' ? CRICKETS_URL : BIRDS_URL;
      sync();
    },

    /** 한 발을 디딘 소리입니다. */
    step: (footing: Footing, isRunning: boolean) => play(footing, isRunning ? LOUDER.running : 0),
  };
};

export type VillageSound = ReturnType<typeof createVillageSound>;

/** 페이지를 옮겨 다녀도 켜 둔 것이 이어지도록 하나만 둡니다. */
export const villageSound = createVillageSound();
