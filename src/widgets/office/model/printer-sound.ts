/** 종이를 끌어가는 롤러와 마지막 걸쇠의 소리입니다. 첫 사용자 입력에서만 장치를 열고 닫을 때 재생도 멈춥니다. */
export const createPrinterSound = () => {
  let context: AudioContext | undefined;
  const enable = () => {
    if (typeof AudioContext === 'undefined') return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch {
      /* 소리를 낼 수 없는 기기도 문서를 꺼낼 수 있습니다. */
    }
  };
  const play = () => {
    if (!context || context.state === 'closed') return;
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(rate * 1.46), rate);
    const data = buffer.getChannelData(0);
    let rumble = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const grain = Math.random() * 2 - 1;
      rumble = rumble * 0.88 + grain * 0.12;
      const roll =
        Math.min(1, t * 22, Math.max(0, 1.34 - t) * 15) * (0.55 + 0.45 * Math.sin(t * 16) ** 4);
      const click = Math.exp(-(((t - 0.04) / 0.014) ** 2)) + Math.exp(-(((t - 1.37) / 0.02) ** 2));
      data[i] =
        roll * (rumble * 0.22 + 0.017 * grain + 0.013 * Math.sin(t * 1030 + 3 * Math.sin(t * 19))) +
        click * (rumble * 0.36 + grain * 0.055);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
  };
  return {
    enable,
    play,
    dispose: () => {
      void context?.close().catch(() => {});
      context = undefined;
    },
  };
};
