import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const load = vi.fn();

/** 모듈이 목록을 한 번만 연결하므로 검사마다 새로 불러옵니다. */
const setup = async () => {
  vi.resetModules();
  return (await import('@/entities/guestbook/lib/load-handwriting')).loadHandwriting;
};
const findLinks = () => [...document.head.querySelectorAll('link')];

beforeEach(() => {
  load.mockReset().mockResolvedValue([]);
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load } });
});
afterEach(() => {
  document.head.replaceChildren();
  Reflect.deleteProperty(document, 'fonts');
});

it('글씨체 목록이 연결된 뒤에, 쪽지에 쓰인 글씨체마다 그 글자로 받아야 한다', async () => {
  const loadHandwriting = await setup();
  const done = loadHandwriting(['안녕', 'ありがとう', '반가워', '한글とかな']);
  expect(load).not.toHaveBeenCalled();
  findLinks()[0].dispatchEvent(new Event('load'));
  await done;

  expect(load.mock.calls).toEqual([
    ['1em "Chaen Hand KO"', '안녕반가워'],
    ['1em "Chaen Hand JA"', 'ありがとう'],
  ]);
  await loadHandwriting(['또']);
  expect(findLinks()).toHaveLength(1);
});

it('목록을 받지 못했다면 알리고, 다음에 열 때 다시 받아야 한다', async () => {
  const loadHandwriting = await setup();
  const failed = loadHandwriting(['안녕']);
  findLinks()[0].dispatchEvent(new Event('error'));
  await expect(failed).rejects.toThrow('손글씨체 목록');

  const again = loadHandwriting(['안녕']);
  expect(findLinks()).toHaveLength(1);
  findLinks()[0].dispatchEvent(new Event('load'));
  await again;
  expect(load).toHaveBeenCalledOnce();
});
