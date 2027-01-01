/**
 * 발행된 본문을 에디터 미리보기와 같은 모양으로 그리는 chaeditor의 렌더러입니다.
 *
 * 화면은 이 경로로 불러오지만 앱 빌드에서는 서버가 만든 HTML을 보여 주는
 * `app/shims/markdown-renderer.tsx`로 바뀝니다(`spike/react-router/vite.config.ts`).
 */
export { MarkdownRenderer } from 'chaeditor/renderer';
