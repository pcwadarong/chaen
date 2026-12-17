/** 브라우저에서 서버 함수를 부릅니다. 쓰기 함수는 서버가 거절합니다. */
export const callAction = async (name: string, args: unknown[]) => {
  const response = await fetch('/_action', {
    body: JSON.stringify({ args, name }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });

  return response.json();
};
