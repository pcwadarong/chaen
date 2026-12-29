import { fireEvent } from '@testing-library/react';

import { createWalkInput } from '@/entities/walker/model/walk-input';

describe('createWalkInput', () => {
  let input: ReturnType<typeof createWalkInput>;
  let stop: () => void;

  beforeEach(() => {
    input = createWalkInput();
    stop = input.listen();
  });
  afterEach(() => {
    stop();
    document.body.innerHTML = '';
  });

  it('두 방향키를 함께 누르면, 한 방향으로 걸을 때와 빠르기가 같아야 한다', () => {
    fireEvent.keyDown(window, { code: 'KeyW' });
    fireEvent.keyDown(window, { code: 'ArrowRight' });
    const { x, y } = input.readMove();

    expect(Math.hypot(x, y)).toBeCloseTo(1);
    expect(x).toBeGreaterThan(0);
    expect(y).toBeGreaterThan(0);
  });

  it('Shift를 누르고 있으면 뛰고, 조이스틱은 끝까지 밀어야 뛰어야 한다', () => {
    fireEvent.keyDown(window, { code: 'KeyW', shiftKey: true });
    expect(input.readMove().isRunning).toBe(true);
    fireEvent.keyUp(window, { code: 'KeyW' });

    input.setStick({ x: 0, y: 0.6 });
    expect(input.readMove().isRunning).toBe(false);
    input.setStick({ x: 0, y: 1 });
    expect(input.readMove()).toEqual({ isRunning: true, x: 0, y: 1 });
  });

  it('조이스틱에 손가락만 얹으면, 걷지 않아야 한다', () => {
    input.setStick({ x: 0.05, y: 0.05 });

    expect(input.readMove()).toEqual({ isRunning: false, x: 0, y: 0 });
  });

  it('키를 누른 채 창을 떠나면, 돌아왔을 때 혼자 걷지 않아야 한다', () => {
    fireEvent.keyDown(window, { code: 'KeyW' });
    fireEvent.keyDown(window, { code: 'KeyZ' });
    fireEvent.blur(window);

    expect(input.readMove()).toMatchObject({ x: 0, y: 0 });
    expect(input.readLook().turn).toBe(0);
  });

  it('둘러보는 키를 누르는 동안만, 돌고 다가가야 한다', () => {
    fireEvent.keyDown(window, { code: 'KeyX', key: 'x' });
    // 프랑스 자판의 빼기는 숫자 6 자리에 있습니다.
    fireEvent.keyDown(window, { code: 'Digit6', key: '-' });
    expect(input.readLook()).toEqual({ turn: 1, zoom: -1 });

    fireEvent.keyUp(window, { code: 'KeyX', key: 'x' });
    fireEvent.keyUp(window, { code: 'Digit6', key: '-' });
    expect(input.readLook()).toEqual({ turn: 0, zoom: 0 });
  });

  it('브라우저의 확대 단축키는, 마을이 가로채지 않아야 한다', () => {
    fireEvent.keyDown(window, { code: 'Equal', key: '=', metaKey: true });

    expect(input.readLook().zoom).toBe(0);
  });

  it.each([
    ['걷는', 'KeyW'],
    ['둘러보는', 'KeyX'],
  ])('%s 키를 누른 채 Command를 누르면, 키를 뗀 것을 몰라도 멈춰야 한다', (_, code) => {
    fireEvent.keyDown(window, { code });
    fireEvent.keyDown(window, { code: 'MetaLeft', key: 'Meta', metaKey: true });
    fireEvent.keyUp(window, { code: 'MetaLeft', key: 'Meta' });

    expect(input.readMove()).toMatchObject({ x: 0, y: 0 });
    expect(input.readLook().turn).toBe(0);
  });

  it('조이스틱을 민 채 Command를 눌러도, 계속 걸어야 한다', () => {
    input.setStick({ x: 0, y: 0.8 });
    fireEvent.keyDown(window, { code: 'MetaLeft', key: 'Meta', metaKey: true });

    expect(input.readMove().y).toBeGreaterThan(0);
  });

  it('스페이스를 누르고 있어도, 한 번만 뛰어야 한다', () => {
    fireEvent.keyDown(window, { code: 'Space' });
    expect(input.takeJump()).toBe(true);
    fireEvent.keyDown(window, { code: 'Space', repeat: true });

    expect(input.takeJump()).toBe(false);
  });

  it('버튼에 초점이 있거나 글을 쓰는 중이면, 키를 가로채지 않아야 한다', () => {
    const button = document.createElement('button');
    const field = document.createElement('input');
    document.body.append(button, field);

    // `fireEvent`는 기본 동작을 막지 않았을 때 참을 돌려줍니다.
    expect(fireEvent.keyDown(button, { code: 'Space' })).toBe(true);
    expect(input.takeJump()).toBe(false);
    expect(fireEvent.keyDown(field, { code: 'KeyW' })).toBe(true);
    expect(input.readMove()).toMatchObject({ x: 0, y: 0 });
  });

  it('메뉴 서랍 안에서 누른 키라면, 뒤의 장면에서 걷지 않아야 한다', () => {
    const drawer = document.createElement('div');
    drawer.setAttribute('aria-modal', 'true');
    const link = document.createElement('a');
    drawer.append(link);
    document.body.append(drawer);

    expect(fireEvent.keyDown(link, { code: 'ArrowUp' })).toBe(true);
    expect(input.readMove()).toMatchObject({ x: 0, y: 0 });
  });

  it('다른 화면을 보는 동안에는, 키를 가로채지 않고 걷지도 않아야 한다', () => {
    // 먼저 듣던 입력이 키를 가로채면, 이 입력이 가로챘는지 알 수 없습니다.
    stop();
    const viewer = createWalkInput();
    let isAway = false;
    stop = viewer.listen(() => isAway);
    fireEvent.keyDown(window, { code: 'KeyW' });
    expect(viewer.readMove().y).toBe(1);

    isAway = true;
    // 누르고 있던 키와 서로 지우지 않는 방향이라, 하나라도 남으면 드러납니다.
    expect(fireEvent.keyDown(window, { code: 'ArrowRight' })).toBe(true);
    expect(viewer.readMove()).toMatchObject({ x: 0, y: 0 });
  });
});
