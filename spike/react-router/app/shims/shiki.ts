import { createBundledHighlighter, createSingletonShorthands } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

/**
 * rehype-pretty-code가 부르는 `getSingletonHighlighter`만 내보냅니다.
 * 기본 shiki는 실행 중에 WebAssembly를 만드는데 Workers가 이를 막으므로 JS 정규식 엔진을 씁니다.
 */
const createHighlighter = createBundledHighlighter({
  engine: () => createJavaScriptRegexEngine({ forgiving: true }),
  langs: {
    bash: () => import('shiki/langs/bash.mjs'),
    css: () => import('shiki/langs/css.mjs'),
    diff: () => import('shiki/langs/diff.mjs'),
    docker: () => import('shiki/langs/docker.mjs'),
    dockerfile: () => import('shiki/langs/docker.mjs'),
    glsl: () => import('shiki/langs/glsl.mjs'),
    go: () => import('shiki/langs/go.mjs'),
    graphql: () => import('shiki/langs/graphql.mjs'),
    html: () => import('shiki/langs/html.mjs'),
    java: () => import('shiki/langs/java.mjs'),
    javascript: () => import('shiki/langs/javascript.mjs'),
    js: () => import('shiki/langs/javascript.mjs'),
    json: () => import('shiki/langs/json.mjs'),
    jsonc: () => import('shiki/langs/jsonc.mjs'),
    jsx: () => import('shiki/langs/jsx.mjs'),
    markdown: () => import('shiki/langs/markdown.mjs'),
    md: () => import('shiki/langs/markdown.mjs'),
    py: () => import('shiki/langs/python.mjs'),
    python: () => import('shiki/langs/python.mjs'),
    sh: () => import('shiki/langs/bash.mjs'),
    shell: () => import('shiki/langs/bash.mjs'),
    shellscript: () => import('shiki/langs/bash.mjs'),
    sql: () => import('shiki/langs/sql.mjs'),
    ts: () => import('shiki/langs/typescript.mjs'),
    tsx: () => import('shiki/langs/tsx.mjs'),
    typescript: () => import('shiki/langs/typescript.mjs'),
    yaml: () => import('shiki/langs/yaml.mjs'),
    yml: () => import('shiki/langs/yaml.mjs'),
    zsh: () => import('shiki/langs/bash.mjs'),
  },
  themes: { 'github-dark': () => import('shiki/themes/github-dark.mjs') },
});

export const { getSingletonHighlighter } = createSingletonShorthands(createHighlighter);
