/** @vitest-environment node */

import {
  parseRichMarkdownSegments,
  parseToggleTitle,
} from '@/entities/editor-core/model/markdown-segments';

describe('rich-markdown segment parser', () => {
  it('heading prefix가 포함된 toggle title이 주어지면, parseToggleTitle은 heading level과 표시 title을 분리해야 한다', () => {
    expect(parseToggleTitle('### 토글 제목')).toEqual({
      headingLevel: 3,
      title: '토글 제목',
    });
  });

  it('여러 custom syntax block이 섞여 있으면, parseRichMarkdownSegments는 markdown chunk와 custom segment 순서를 그대로 유지해야 한다', () => {
    expect(
      parseRichMarkdownSegments(
        [
          '앞 문단',
          ':::gallery',
          '![첫 번째](https://example.com/one.png)',
          '![두 번째](https://example.com/two.png)',
          ':::',
          '<Video provider="youtube" id="dQw4w9WgXcQ" />',
          '<Attachment href="https://example.com/resume.pdf" name="resume.pdf" size="2048" type="application/pdf" />',
          '<Math block="true">a^2 + b^2 = c^2</Math>',
          '-# 보조 문구',
        ].join('\n'),
      ),
    ).toEqual([
      {
        markdown: '앞 문단',
        type: 'markdown',
      },
      {
        items: [
          {
            alt: '첫 번째',
            sourceOffset: expect.any(Number),
            src: 'https://example.com/one.png',
            viewerId: 'markdown-image-0',
          },
          {
            alt: '두 번째',
            sourceOffset: expect.any(Number),
            src: 'https://example.com/two.png',
            viewerId: 'markdown-image-1',
          },
        ],
        type: 'gallery',
      },
      {
        provider: 'youtube',
        src: undefined,
        type: 'video',
        videoId: 'dQw4w9WgXcQ',
      },
      {
        contentType: 'application/pdf',
        fileName: 'resume.pdf',
        fileSize: 2048,
        href: 'https://example.com/resume.pdf',
        type: 'attachment',
      },
      {
        formula: 'a^2 + b^2 = c^2',
        isBlock: true,
        type: 'math',
      },
      {
        content: '보조 문구',
        type: 'subtext',
      },
    ]);
  });

  it('fenced code block 안에 custom syntax가 있어도, parseRichMarkdownSegments는 전체 block을 plain markdown로 유지해야 한다', () => {
    expect(
      parseRichMarkdownSegments(
        ['```md', '<Video provider="youtube" id="dQw4w9WgXcQ" />', '```'].join('\n'),
      ),
    ).toEqual([
      {
        markdown: ['```md', '<Video provider="youtube" id="dQw4w9WgXcQ" />', '```'].join('\n'),
        type: 'markdown',
      },
    ]);
  });

  it('toggle 본문 안의 fenced code block에 :::가 있어도, parseRichMarkdownSegments는 fenced block을 유지한 채 toggle을 끝까지 파싱해야 한다', () => {
    expect(
      parseRichMarkdownSegments(
        [':::toggle ## 제목', '```ts', "const marker = ':::';", '```', '실제 내용', ':::'].join(
          '\n',
        ),
      ),
    ).toEqual([
      {
        content: ['```ts', "const marker = ':::';", '```', '실제 내용'].join('\n'),
        headingLevel: 2,
        title: '제목',
        type: 'toggle',
      },
    ]);
  });

  it('토글 안에 다른 블록이 있으면, 바깥 토글은 짝이 맞는 닫는 줄까지를 본문으로 가져야 한다', () => {
    const segments = parseRichMarkdownSegments(
      [':::toggle 겉', ':::align center', '안쪽', ':::', '이어지는 내용', ':::', '토글 뒤'].join(
        '\n',
      ),
    );

    expect(segments).toEqual([
      {
        content: [':::align center', '안쪽', ':::', '이어지는 내용'].join('\n'),
        headingLevel: null,
        title: '겉',
        type: 'toggle',
      },
      { markdown: '토글 뒤', type: 'markdown' },
    ]);
  });

  it('갤러리 이미지의 주소나 설명에 이스케이프가 있으면, 원래 주소와 설명으로 되돌려야 한다', () => {
    const [gallery] = parseRichMarkdownSegments(
      [
        ':::gallery',
        '![하나](https://example.com/a_\\(1\\).png)',
        '![a\\]b](https://example.com/b.png)',
        ':::',
      ].join('\n'),
    );

    expect(gallery).toMatchObject({
      items: [
        { alt: '하나', src: 'https://example.com/a_(1).png' },
        { alt: 'a]b', src: 'https://example.com/b.png' },
      ],
      type: 'gallery',
    });
  });

  it('첨부 주소가 http나 사이트 안의 경로가 아니면, 첨부를 만들지 않아야 한다', () => {
    expect(
      parseRichMarkdownSegments(
        '<Attachment href="javascript:alert(1)" name="x" size="1" type="t" />',
      ),
    ).toEqual([]);
  });
});
