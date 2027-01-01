import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';

import { messagesByLocale } from '@/i18n/messages';

import { mountIslands } from './islands/mount';
import { renderMarkdown } from './render-markdown.server';

const messages = messagesByLocale.ko;
const image = (name: string) => `![${name}](https://example.com/${encodeURIComponent(name)}.png)`;
const codeBlock = ['```ts', 'const answer = 42;', '```'].join('\n');

let unmount: (() => void) | undefined;

/** 서버가 만든 본문을 화면에 놓고, 브라우저처럼 본문 속 기능을 연결합니다. */
const openBody = async (markdown: string) => {
  const container = document.createElement('div');
  container.innerHTML = await renderMarkdown({ locale: 'ko', markdown });
  document.body.append(container);
  await act(async () => {
    unmount = mountIslands(container, { messages, queryClient: new QueryClient() });
    await import('chaeditor/renderer-client');
  });

  return container;
};

/** 표시에 적힌 이름과 값을 나온 순서대로 읽습니다. */
const readMarkers = (html: string) => {
  const template = document.createElement('template');
  template.innerHTML = html;

  return [...template.content.querySelectorAll<HTMLElement>('[data-island]')].map(element => ({
    name: element.dataset.island,
    props: JSON.parse(element.dataset.props ?? '{}') as Record<string, unknown>,
  }));
};

describe('발행된 본문', () => {
  beforeEach(() => {
    // jsdom에는 스크롤이 없습니다.
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.scrollTo = vi.fn();
  });

  afterEach(async () => {
    await act(async () => {
      unmount?.();
      await new Promise(resolve => setTimeout(resolve));
    });
    unmount = undefined;
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('데이터 블록은 코드가 아니라 그림으로 그려야 한다', async () => {
    const html = await renderMarkdown({
      locale: 'ko',
      markdown: ['```flow', '반죽 -> 발효 -> 굽기', '```'].join('\n'),
    });

    expect(html).toContain('data-markdown-data-block="flow"');
    expect(html).not.toContain('<pre');
  });

  it('본문 속 부품의 표시에는 함수, 이미지 목록, 화면 문구를 적지 않아야 한다', async () => {
    const html = await renderMarkdown({
      locale: 'ko',
      markdown: [
        image('하나'),
        ':::gallery',
        image('둘'),
        ':::',
        '[카드](https://example.com "card")',
        '||비밀||',
      ].join('\n\n'),
    });
    const markers = readMarkers(html);

    expect(markers.map(({ name }) => name)).toEqual([
      'MarkdownImage',
      'MarkdownGallery',
      'LinkEmbedCard',
      'MarkdownSpoilerButton',
    ]);
    for (const { props } of markers) {
      expect(props).not.toHaveProperty('fetchLinkPreviewMeta');
      expect(props).not.toHaveProperty('imageViewerLabels');
      expect(props).not.toHaveProperty('viewerItems');
    }
  });

  it.each([
    ['토글', ':::toggle ## 제목'],
    ['정렬 블록', ':::align center'],
  ])('코드 블록과 %s이 같이 있어도 누른 이미지가 열려야 한다', async (_, opening) => {
    await openBody(
      [image('하나'), codeBlock, image('둘'), `${opening}\n${image('셋')}\n:::`].join('\n\n'),
    );

    for (const name of ['하나', '둘', '셋']) {
      fireEvent.click(
        screen.getByRole('button', { name: `${name} · ${messages.ImageViewer.openAriaLabel}` }),
      );
      const dialog = await screen.findByRole('dialog');

      expect(within(dialog).getAllByAltText(name).length).toBeGreaterThan(0);
      expect(dialog.querySelector('[aria-current="true"] img')?.getAttribute('src')).toBe(
        `https://example.com/${encodeURIComponent(name)}.png`,
      );

      fireEvent.click(
        within(dialog).getByRole('button', { name: messages.ImageViewer.closeAriaLabel }),
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
  });

  it('링크 카드는 이 앱의 조회 주소에서 받은 제목을 보여 줘야 한다', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({
        description: '설명',
        favicon: null,
        image: null,
        siteName: 'example.com',
        title: '받아 온 제목',
        url: 'https://example.com/',
      }),
    );

    await openBody('[카드](https://example.com "card")');

    expect(await screen.findByRole('link', { name: '받아 온 제목' })).toBeTruthy();
    expect(fetchMock.mock.calls[0]?.[0]).toMatch(/^\/api\/og\?url=/);
  });

  it('서버가 만든 HTML을 이어받을 때 id 말고는 다르게 그리지 않아야 한다', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await openBody(
      ['||비밀||', image('하나'), `:::gallery\n${image('둘')}\n${image('셋')}\n:::`].join('\n\n'),
    );

    // 연결마다 id 앞에 이름을 붙여서 id는 늘 다릅니다. React는 서버가 쓴 id를 그대로 둡니다.
    const differences = consoleError.mock.calls
      .flat()
      .flatMap(part => String(part).split('\n'))
      .filter(line => /^[+-]\s+[\w-]+=/.test(line))
      .filter(line => !/^[+-]\s+(id|aria-describedby|aria-labelledby)=/.test(line));

    expect(differences).toEqual([]);
  });
});
