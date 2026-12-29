import { zoomKey } from '@/entities/walker/model/camera-input';
import { isInModal, isTypingTarget } from '@/shared/lib/dom/is-typing-target';

/** 오른쪽과 위쪽이 양수인 방향입니다. 길이는 1을 넘지 않습니다. */
export type StickMove = { x: number; y: number };

const NO_LOOK = Object.freeze({ turn: 0, zoom: 0 });
const NO_MOVE = Object.freeze({ isRunning: false, x: 0, y: 0 });

const KEY_MOVES: Record<string, readonly [x: number, y: number]> = {
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyS: [0, -1],
  KeyW: [0, 1],
};
/** 둘러보는 키입니다. 걷는 왼손 바로 아래에 있습니다. */
const KEY_TURNS: Record<string, number> = { KeyX: 1, KeyZ: -1 };
/** 조이스틱을 이만큼 넘게 밀면 뜁니다. */
const STICK_RUN = 0.9;
/** 엄지를 얹기만 해도 걷지 않게 비워 두는 몫입니다. */
const STICK_DEAD = 0.14;

/** 조이스틱을 끝까지 밀어 뛰는 중인지입니다. */
export const isStickRunning = ({ x, y }: StickMove) => Math.hypot(x, y) >= STICK_RUN;

/**
 * 키보드와 조이스틱을 모아 한 프레임의 조작으로 바꿉니다.
 *
 * @returns 조작을 읽고 쓰는 함수와, 키보드를 듣기 시작하는 `listen`입니다.
 */
export const createWalkInput = () => {
  const heldKeys = new Set<string>();
  const heldLooks = new Map<string, { turn: number; zoom: number }>();
  let isShiftHeld = false;
  let isJumpAsked = false;
  let stick: StickMove = { x: 0, y: 0 };

  /** 점프를 부탁합니다. 다음 프레임에 뜁니다. */
  const requestJump = () => {
    isJumpAsked = true;
  };

  /** 눌린 키만 놓습니다. */
  const releaseKeys = () => {
    heldKeys.clear();
    heldLooks.clear();
    isShiftHeld = false;
  };

  /** 누르고 있던 것을 모두 놓습니다. 창을 떠나면 키를 떼도 알 수 없습니다. */
  const release = () => {
    releaseKeys();
    stick = { x: 0, y: 0 };
  };

  const pressKey = (event: KeyboardEvent) => {
    isShiftHeld = event.shiftKey;
    // 맥은 Command를 누른 동안 다른 키를 뗀 것을 알려 주지 않습니다.
    if (event.key === 'Meta') releaseKeys();
    if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
    if (isInModal(event.target)) return;
    if (event.code in KEY_MOVES) {
      event.preventDefault();
      heldKeys.add(event.code);
    }
    const turn = KEY_TURNS[event.code] ?? 0;
    const zoom = zoomKey(event.key);
    if (turn !== 0 || zoom !== 0) heldLooks.set(event.code, { turn, zoom });
    // 버튼이나 링크에 초점이 있을 때의 Space는 그 버튼의 것입니다.
    const isOnControl = event.target instanceof Element && event.target.closest('a, button');
    if (event.code === 'Space' && !isOnControl) {
      event.preventDefault();
      if (!event.repeat) requestJump();
    }
  };
  const handleKeyUp = (event: KeyboardEvent) => {
    isShiftHeld = event.shiftKey;
    heldKeys.delete(event.code);
    heldLooks.delete(event.code);
  };

  return {
    /**
     * 키보드를 듣습니다. 돌려준 함수를 부르면 그칩니다.
     *
     * @param isAway 참이면 키를 다른 화면에 넘깁니다. 걷지 않는 동안 스크롤을 막지 않게 합니다.
     */
    listen: (isAway: () => boolean = () => false) => {
      const handleKeyDown = (event: KeyboardEvent) => {
        if (isAway()) releaseKeys();
        else pressKey(event);
      };
      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      window.addEventListener('blur', release);

      return () => {
        release();
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('blur', release);
      };
    },

    /** 키보드로 둘러보는 방향입니다. 오른쪽과 다가가는 쪽이 양수입니다. */
    readLook: () => {
      if (!heldLooks.size) return NO_LOOK;
      const look = { turn: 0, zoom: 0 };
      heldLooks.forEach(({ turn, zoom }) => {
        look.turn += turn;
        look.zoom += zoom;
      });

      return look;
    },

    /** 이번 프레임의 방향입니다. 키보드를 누르고 있으면 조이스틱보다 먼저입니다. */
    readMove: (): StickMove & { isRunning: boolean } => {
      if (!heldKeys.size && stick.x === 0 && stick.y === 0) return NO_MOVE;
      let x = 0;
      let y = 0;
      heldKeys.forEach(code => {
        x += KEY_MOVES[code][0];
        y += KEY_MOVES[code][1];
      });
      const length = Math.hypot(x, y);
      if (length > 0) return { isRunning: isShiftHeld, x: x / length, y: y / length };

      const push = Math.min(1, Math.hypot(stick.x, stick.y));
      if (push < STICK_DEAD) return NO_MOVE;
      const strength = (push - STICK_DEAD) / (1 - STICK_DEAD) / push;

      return { isRunning: push >= STICK_RUN, x: stick.x * strength, y: stick.y * strength };
    },

    release,
    requestJump,

    /** 조이스틱을 민 방향을 적습니다. */
    setStick: (move: StickMove) => {
      stick = move;
    },

    /** 눌린 점프를 꺼냅니다. */
    takeJump: () => {
      const isAsked = isJumpAsked;
      isJumpAsked = false;

      return isAsked;
    },
  };
};

export type WalkInputSource = ReturnType<typeof createWalkInput>;
