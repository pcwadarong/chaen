/** `FormData`는 JSON에 담기지 않아서 이름과 값의 목록으로 바꿉니다. 이 사이트의 폼에는 파일이 없습니다. */
const encode = (value: unknown) =>
  value instanceof FormData ? { formData: [...value.entries()] } : { value };

/**
 * 브라우저에서 서버 함수를 부릅니다. 서버의 허용 목록(app/routes/action.ts)에 있는 함수만 실행됩니다.
 * Next의 서버 함수처럼, 서버에서 던진 오류는 다시 던지고 redirect()는 그 주소로 옮겨 갑니다.
 */
export const callAction = async (name: string, args: unknown[]) => {
  const response = await fetch('/_action', {
    body: JSON.stringify({ args: args.map(encode), name }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });
  const body = await response.json();

  if (typeof body?.__redirect === 'string') {
    window.location.assign(body.__redirect);
    // 페이지가 바뀌는 동안 호출부가 성공으로 보고 화면을 바꾸지 않게, 끝나지 않는 약속을 돌려줍니다.
    return new Promise<never>(() => {});
  }
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : 'action failed');

  return body;
};
