/** 페이지가 말릴 때의 마찰음과 종이가 안착할 때의 작은 소리를 한 번만 합성합니다. */
const paperNoise = (context: AudioContext) => {
  const buffer = context.createBuffer(1, Math.round(context.sampleRate * 0.43), context.sampleRate);
  const samples = buffer.getChannelData(0);
  let previous = 0;
  let grain = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / context.sampleRate;
    const noise = Math.random() * 2 - 1;
    if (i % 140 === 0) grain = 0.5 + 0.5 * Math.random();
    const swipe = Math.sin(Math.PI * Math.min(1, t / 0.31)) ** 2;
    const settle = Math.exp(-(((t - 0.342) / 0.018) ** 2));
    samples[i] = (noise - previous * 0.7) * grain * (0.19 * swipe + 0.095 * settle);
    previous = noise;
  }
  return buffer;
};

/** 사용자 입력 안에서만 재생 장치를 열고, 노트를 닫을 때 해당 장치까지 반환합니다. */
export const createPageSound = () => {
  let player: { context: AudioContext; buffer: AudioBuffer } | undefined;
  /** 장치가 없거나 소리가 차단돼도 노트 조작은 유지합니다. */
  const rustle = () => {
    if (typeof AudioContext === 'undefined') return;
    try {
      if (!player) {
        const context = new AudioContext();
        player = { context, buffer: paperNoise(context) };
      }
      const { context, buffer } = player;
      if (context.state === 'suspended') void context.resume().catch(() => {});
      const sound = context.createBufferSource();
      sound.buffer = buffer;
      sound.playbackRate.value = 0.94 + Math.random() * 0.12;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 3600;
      filter.frequency.exponentialRampToValueAtTime(1450, context.currentTime + 0.38);
      filter.Q.value = 0.68;
      sound.connect(filter).connect(context.destination);
      sound.start();
    } catch {
      // 일부 브라우저는 출력 장치가 없으면 AudioContext 생성부터 실패합니다.
    }
  };
  /** 닫아 둔 장치는 다음 제스처에서 새로 엽니다. */
  const close = () => {
    void player?.context.close().catch(() => {});
    player = undefined;
  };
  return { rustle, close };
};
