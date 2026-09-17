import { render } from '@testing-library/react';
import React, { useRef } from 'react';

import {
  COMMENT_COMPOSE_FIXED_HEIGHT_CSS_VAR,
  useCommentComposeFixedHeightVar,
} from '@/shared/ui/comment-compose/use-comment-compose-fixed-height-var';

const FormHarness = ({ isEnabled }: { isEnabled: boolean }) => {
  const formRef = useRef<HTMLFormElement | null>(null);

  useCommentComposeFixedHeightVar(formRef, isEnabled);

  return <form ref={formRef} />;
};

const readHeightVar = () =>
  document.documentElement.style.getPropertyValue(COMMENT_COMPOSE_FIXED_HEIGHT_CSS_VAR);

describe('useCommentComposeFixedHeightVar', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty(COMMENT_COMPOSE_FIXED_HEIGHT_CSS_VAR);
  });

  it('하단 고정 폼이 붙으면 실측 높이를 CSS 변수로 기록한다', () => {
    render(<FormHarness isEnabled />);

    expect(readHeightVar()).toBe('0px');
  });

  it('폼이 사라지면 변수를 지운다 - 다른 페이지가 남은 높이만큼 빈 여백을 잡으면 안 된다', () => {
    const { unmount } = render(<FormHarness isEnabled />);

    unmount();

    expect(readHeightVar()).toBe('');
  });

  it('임베디드 레이아웃처럼 비활성일 때는 변수를 건드리지 않는다', () => {
    render(<FormHarness isEnabled={false} />);

    expect(readHeightVar()).toBe('');
  });
});
