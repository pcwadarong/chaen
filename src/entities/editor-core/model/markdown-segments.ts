/**
 * 발행된 글과 에디터 미리보기가 같은 규칙으로 글을 나누도록, chaeditor의 해석 함수를 그대로 씁니다.
 */
export {
  type MarkdownSegment,
  parseRichMarkdownSegments,
  parseToggleTitle,
  type RichMarkdownRenderArgs,
} from 'chaeditor/core';
