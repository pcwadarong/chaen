import { PRINTER_CALL } from '@/widgets/office/model/office';

/** 종이를 끌어가는 롤러와 마지막 걸쇠의 소리입니다. 첫 사용자 입력에서만 장치를 열고 닫을 때 재생도 멈춥니다. */
export const createPrinterSound = () => {
  let context: AudioContext | undefined;
  let isOn = true;
  /** 프린터를 처음 누른 순간에만 장치를 엽니다. */
  const enable = () => {
    if (!isOn || typeof AudioContext === 'undefined') return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch {
      /* 소리를 낼 수 없는 기기도 문서를 꺼낼 수 있습니다. */
    }
  };
  /** 출력 시작과 함께 종이 한 장이 나오는 길이만큼 재생합니다. */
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
  /**
   * 처음 들어왔을 때 짧게 세 번 울려 프린터를 알립니다. 주소로 바로 들어와 아직 아무것도 누르지 않았으면
   * 브라우저가 소리를 막으므로 장치를 열지 않습니다.
   */
  const call = () => {
    if (!isOn || !navigator.userActivation?.hasBeenActive) return;
    enable();
    if (!context) return;
    const from = context.currentTime + 0.02;
    const { beats } = PRINTER_CALL;
    for (const [index, beat] of beats.entries()) {
      const at = from + (beat - beats[0]) / 1000;
      const length = index === beats.length - 1 ? 0.16 : 0.08;
      const tone = new OscillatorNode(context, { type: 'triangle', frequency: 1760 });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.09, at + 0.008);
      gain.gain.setValueAtTime(0.09, at + length - 0.03);
      gain.gain.linearRampToValueAtTime(0, at + length);
      tone.connect(gain).connect(context.destination);
      tone.start(at);
      tone.stop(at + length);
    }
  };
  /** 창을 닫거나 소리를 끄면 남은 롤러 소리와 장치를 함께 정리합니다. */
  const dispose = () => {
    void context?.close().catch(() => {});
    context = undefined;
  };
  return {
    call,
    enable,
    play,
    dispose,
    /** 장치를 열지 않고 소리 설정만 읽습니다. */
    isOn: () => isOn,
    /** 설정을 켜더라도 프린터를 누르기 전까지 장치를 만들지 않습니다. */
    setOn: (next: boolean) => {
      isOn = next;
      if (!next) dispose();
    },
  };
};
