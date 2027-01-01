import { type Handwriting, pickHandwriting } from '@/entities/guestbook/lib/pick-handwriting';

/** 세 언어의 손글씨체입니다. 일본어는 쪽지에 나온 글자가 든 조각만 받습니다. */
const STYLESHEET_HREF = '/typography/hand.v1.css';

const FAMILIES: Record<Handwriting, string> = {
  fr: 'Chaen Hand FR',
  ja: 'Chaen Hand JA',
  ko: 'Ryurue',
};

let stylesheet: Promise<void> | undefined;

/** 글씨체 목록은 한 번만 연결합니다. 받지 못하면 다음에 다시 받습니다. */
const loadStylesheet = () => {
  stylesheet ??= new Promise<void>((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = STYLESHEET_HREF;
    link.onload = () => resolve();
    link.onerror = () => {
      stylesheet = undefined;
      link.remove();
      reject(new Error(`손글씨체 목록을 받지 못했습니다: ${STYLESHEET_HREF}`));
    };
    document.head.append(link);
  });

  return stylesheet;
};

/**
 * 글을 적을 손글씨체를 모두 받습니다. 한글 글씨체는 파일 하나가 4MB입니다. 저작권자가 허가 없는 수정을 막아
 * 조각으로 나눌 수 없으므로, 글을 보여 주기 전에 먼저 받기 시작합니다.
 *
 * @param texts 쪽지에 적을 글입니다. 글마다 `pickHandwriting`이 고른 글씨체를 받습니다.
 * @throws 목록이나 글씨체를 받지 못하면 오류를 냅니다.
 */
export const loadHandwriting = async (texts: readonly string[]) => {
  const written = new Map<Handwriting, string>();
  for (const text of texts) {
    const script = pickHandwriting(text);
    if (script) written.set(script, (written.get(script) ?? '') + text);
  }
  await loadStylesheet();
  await Promise.all(
    [...written].map(([script, text]) => document.fonts.load(`1em "${FAMILIES[script]}"`, text)),
  );
};

/** 보고 있는 언어로 쪽지를 쓸 때의 글씨체를 받게 하는 글자입니다. 영어는 한글 글씨체로 적습니다. */
const SAMPLES: Record<string, string> = { fr: 'é', ja: 'あ' };

/** @param locale 화면 언어입니다. */
export const sampleHandwriting = (locale: string) => SAMPLES[locale] ?? '가';
