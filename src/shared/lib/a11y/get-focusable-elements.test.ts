import { expect, it } from 'vitest';

import { getFocusableElements } from '@/shared/lib/a11y/get-focusable-elements';

it('화면 폭 때문에 안 보이는 버튼이 있으면 초점을 옮길 목록에서 빼야 한다', () => {
  const container = document.createElement('div');
  container.innerHTML =
    '<button>돌아가기</button><button>닫기</button><button hidden>숨김</button>';
  const [back, close] = container.querySelectorAll('button');
  // jsdom은 배치를 계산하지 않아, 브라우저가 돌려주는 값을 대신 넣습니다.
  back.checkVisibility = () => false;
  close.checkVisibility = () => true;
  expect(getFocusableElements(container)).toEqual([close]);
});
