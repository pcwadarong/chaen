#!/bin/sh
# chaen.work에 배포합니다. 사용: CHAEN_D1_ID=<원격 D1 id> pnpm run deploy
#
# NEXT_PUBLIC_ 값은 빌드할 때 화면 코드에 그대로 들어갑니다. env.sh를 읽은 셸에서 배포하면
# 이 컴퓨터 주소(127.0.0.1:4310)가 들어가 모든 이미지가 깨지므로, 여기서 배포용 값으로 덮어씁니다.
set -eu

if [ -z "${CHAEN_D1_ID:-}" ]; then
  echo 'CHAEN_D1_ID가 없습니다. 원격 D1의 id를 넘기세요.' >&2
  exit 1
fi

cd "$(dirname "$0")/.."
exec env \
  -u PASSWORD_PEPPER \
  -u BETTER_AUTH_SECRET \
  NEXT_PUBLIC_SITE_URL=https://chaen.work \
  NEXT_PUBLIC_FILES_BASE_URL=https://files.chaen.work \
  npx cf deploy "$@"
