/* @vitest-environment node */

import { readFileSync } from 'node:fs';

import { createVillageSound, creekLoudness, findClip } from '@/widgets/village/model/village-sound';

const started: { offset: number }[] = [];
const contexts: FakeContext[] = [];
const samples = new Float32Array(10_000);

class FakeNode {
  buffer = { duration: 10, getChannelData: () => samples, sampleRate: 1000 };
  gain = { setTargetAtTime: vi.fn() };
  connect = (next: unknown) => next;
  start = (_when: number, offset: number) => started.push({ offset });
  stop = vi.fn();
}

class FakeContext {
  currentTime = 0;
  state = 'suspended';
  constructor() {
    contexts.push(this);
  }
  close = vi.fn(async () => undefined);
  decodeAudioData = async () => ({ duration: 10 });
  resume = async () => {
    this.state = 'running';
  };
  suspend = async () => {
    this.state = 'suspended';
  };
}

/** 발소리만 셉니다. 이어 도는 소리는 앞의 여유만큼 건너뛰고 한 번씩 시작합니다. */
const countSteps = () => started.length;
const settle = () => vi.advanceTimersByTimeAsync(1000);

describe('createVillageSound', () => {
  const fetchFile = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    started.length = 0;
    contexts.length = 0;
    samples.fill(0);
    fetchFile.mockReset().mockResolvedValue({ arrayBuffer: async () => null, ok: true });
    vi.stubGlobal('fetch', fetchFile);
    vi.stubGlobal('AudioContext', FakeContext);
    vi.stubGlobal('GainNode', FakeNode);
    vi.stubGlobal('AudioBufferSourceNode', FakeNode);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('켜지 않았으면, 파일을 받지도 소리를 내지도 않아야 한다', async () => {
    const sound = createVillageSound();
    sound.setPresent(true);
    sound.setTime('evening');
    sound.step('grass', false);
    await settle();

    expect(contexts).toHaveLength(0);
    expect(fetchFile).not.toHaveBeenCalled();
  });

  it('켜면 걸을 때마다 소리가 나고, 끄면 나지 않아야 한다', async () => {
    const sound = createVillageSound();
    sound.setPresent(true);
    sound.setOn(true);
    await settle();
    const loops = countSteps();

    sound.step('grass', false);
    sound.land('water');
    expect(countSteps()).toBe(loops + 2);

    sound.setOn(false);
    sound.step('grass', false);
    expect(countSteps()).toBe(loops + 2);
  });

  it('마을이 안 보이면 장치를 재우고, 돌아오면 다시 깨워야 한다', async () => {
    const sound = createVillageSound();
    sound.setPresent(true);
    sound.setOn(true);
    await settle();
    expect(contexts[0].state).toBe('running');

    sound.setPresent(false);
    await settle();
    expect(contexts[0].state).toBe('suspended');

    sound.setPresent(true);
    await settle();
    expect(contexts[0].state).toBe('running');
    expect(sound.isOn()).toBe(true);
  });

  it('밤이라면 새 대신 귀뚜라미를, 낮으로 바뀌면 새를 받아야 한다', async () => {
    const sound = createVillageSound();
    const files = () => fetchFile.mock.calls.map(([url]) => String(url)).join();
    sound.setTime('evening');
    sound.setPresent(true);
    sound.setOn(true);
    await settle();
    expect(files()).toContain('crickets');
    expect(files()).not.toContain('birds');

    sound.setTime('morning');
    await settle();
    expect(files()).toContain('birds');
  });

  it('재생 중인 새소리만 반복 구간과 실제 시작 시각에 맞춰 0~1의 크기를 알려야 한다', async () => {
    const sound = createVillageSound();
    sound.setPresent(true);
    expect(sound.birdLevel()).toBeNull();
    sound.setOn(true);
    expect(sound.birdLevel()).toBeNull();
    const context = contexts[0];
    context.currentTime = 5;
    samples.fill(0.0005, 150, 250).fill(0.008, 650, 750).fill(0.03, 1150, 1250);
    await settle();

    expect(sound.birdLevel()).toBe(0);
    context.currentTime = 5.5;
    const medium = sound.birdLevel();
    expect(medium).toBeGreaterThan(0);
    expect(medium).toBeLessThan(1);
    context.currentTime = 6;
    expect(sound.birdLevel()).toBe(1);
    context.currentTime = 5.5 + 9.6;
    expect(sound.birdLevel()).toBe(medium);

    sound.setPresent(false);
    expect(sound.birdLevel()).toBeNull();
    sound.setPresent(true);
    context.state = 'suspended';
    expect(sound.birdLevel()).toBeNull();
    sound.setTime('evening');
    await settle();
    expect(sound.birdLevel()).toBeNull();
    sound.setTime('morning');
    await settle();
    expect(sound.birdLevel()).toBe(0);
    sound.setOn(false);
    expect(sound.birdLevel()).toBeNull();
  });

  it('파일을 못 받았으면, 다시 켤 때 새로 받아야 한다', async () => {
    fetchFile.mockResolvedValue({ ok: false, status: 503 });
    const sound = createVillageSound();
    sound.setPresent(true);
    sound.setOn(true);
    await settle();
    sound.step('grass', false);
    expect(countSteps()).toBe(0);

    fetchFile.mockResolvedValue({ arrayBuffer: async () => null, ok: true });
    sound.setOn(false);
    sound.setOn(true);
    await settle();
    const loops = countSteps();
    sound.step('grass', false);
    expect(countSteps()).toBe(loops + 1);
  });
});

describe('findClip', () => {
  it('마지막 소리의 끝이, 실제 파일의 길이와 같아야 한다', () => {
    const file = readFileSync('public/sounds/village_steps.v3.wav');
    const bytesPerSecond = file.readUInt32LE(28);
    const samples = file.readUInt32LE(file.indexOf('data') + 4);
    const { from, length } = findClip('splash', 2);

    expect(from + length).toBeCloseTo(samples / bytesPerSecond, 2);
  });
});

describe('creekLoudness', () => {
  it('강에 다가갈수록 커지고, 멀어도 완전히 사라지지 않아야 한다', () => {
    expect(creekLoudness(1)).toBe(1);
    expect(creekLoudness(8)).toBeLessThan(creekLoudness(5));
    expect(creekLoudness(100)).toBeGreaterThan(0);
  });
});
