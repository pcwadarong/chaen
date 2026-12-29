const TEST_ORIGIN = 'https://chaen.work';

/**
 * 라우트의 loader와 action에 넘길 인자를 만듭니다. 라우트마다 인자 타입이 달라 어디에나 들어가는 타입으로 돌려줍니다.
 *
 * @param request - 라우트가 받을 요청입니다.
 * @param options.params - 주소에서 읽은 값입니다.
 * @returns loader나 action에 그대로 넘길 인자입니다.
 */
export const routeArgs = (
  request: Request,
  { params = {} }: { params?: Record<string, string> } = {},
) => ({ params, request }) as never;

/**
 * 같은 사이트에서 보낸 파일 올리기 요청을 만듭니다. 출처가 없으면 `runWriteRoute`가 403으로 막습니다.
 * jsdom의 File은 Node의 Request 본문에 실을 수 없어 `formData`만 바로 돌려줍니다.
 *
 * @param formData - 요청에 담을 값입니다.
 * @returns 출처 확인을 통과하는 요청입니다.
 */
export const createUploadRequest = (formData: FormData) =>
  ({
    formData: async () => formData,
    headers: new Headers({ Origin: TEST_ORIGIN }),
    url: `${TEST_ORIGIN}/api/upload`,
  }) as Request;
