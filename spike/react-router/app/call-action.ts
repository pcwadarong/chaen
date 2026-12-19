/** `FormData`는 JSON에 담기지 않아서 이름과 값의 목록으로 바꿉니다. 이 사이트의 폼에는 파일이 없습니다. */
const encode = (value: unknown) =>
  value instanceof FormData ? { formData: [...value.entries()] } : { value };

/** 브라우저에서 서버 함수를 부릅니다. 서버의 허용 목록(app/routes/action.ts)에 있는 함수만 실행됩니다. */
export const callAction = async (name: string, args: unknown[]) => {
  const response = await fetch('/_action', {
    body: JSON.stringify({ args: args.map(encode), name }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });

  return response.json();
};
