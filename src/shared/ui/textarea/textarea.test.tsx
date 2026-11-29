import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { Textarea } from '@/shared/ui/textarea/textarea';

describe('Textarea', () => {
  it('내용 높이에 맞춰 textarea 높이를 자동 조정한다', () => {
    render(<Textarea aria-label="본문" defaultValue="" rows={1} />);

    const textarea = screen.getByLabelText('본문') as HTMLTextAreaElement;
    let nextScrollHeight = 28;

    Object.defineProperty(textarea, 'scrollHeight', {
      configurable: true,
      get: () => nextScrollHeight,
    });

    fireEvent.change(textarea, { target: { value: '첫 줄' } });
    expect(textarea.style.height).toBe('28px');

    nextScrollHeight = 56;
    fireEvent.change(textarea, { target: { value: '첫 줄\n둘째 줄' } });
    expect(textarea.style.height).toBe('56px');
  });

  it('placeholder가 줄바꿈될 만큼 폭이 좁아도 높이는 내용 기준으로만 잡고 placeholder는 그대로 남는다', () => {
    render(
      <Textarea
        aria-label="본문"
        defaultValue=""
        placeholder="아주 긴 안내 문구입니다."
        rows={1}
      />,
    );

    const textarea = screen.getByLabelText('본문') as HTMLTextAreaElement;

    // 실제 브라우저처럼 placeholder가 남아 있으면 scrollHeight가 더 크게 잡히도록 흉내 냅니다.
    Object.defineProperty(textarea, 'scrollHeight', {
      configurable: true,
      get: () => (textarea.placeholder ? 56 : 28),
    });

    fireEvent.change(textarea, { target: { value: '한 줄' } });

    expect(textarea.style.height).toBe('28px');
    expect(textarea.placeholder).toBe('아주 긴 안내 문구입니다.');
  });
});
