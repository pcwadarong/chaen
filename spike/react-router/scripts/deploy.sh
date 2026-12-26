#!/bin/sh
# chaen.work에 배포합니다. main에 머지하면 Workers Builds가 실행합니다.
# 직접 쓰기: CHAEN_D1_ID=<원격 D1 id> pnpm run deploy
#
# NEXT_PUBLIC_ 값은 빌드할 때 화면 코드에 그대로 들어갑니다. env.sh를 읽은 셸에서 배포하면
# 이 컴퓨터 주소(127.0.0.1:4310)가 들어가 모든 이미지가 깨지므로, 여기서 배포용 값으로 덮어씁니다.
set -eu

if [ -z "${CHAEN_D1_ID:-}" ]; then
  echo 'CHAEN_D1_ID가 없습니다. 원격 D1의 id를 넘기세요.' >&2
  exit 1
fi

cd "$(dirname "$0")/.."
# 화면 스타일은 루트 Panda가 만든 styled-system/styles.css를 그대로 씁니다. 이 파일은 설치할 때만 새로 만들어져,
# 스타일을 고치고 설치 없이 배포하면 새 스타일이 빠진 채 나갑니다. 배포 빌드 전에 늘 다시 만듭니다.
pnpm --dir ../.. run panda:codegen
# 새 코드가 없는 표를 읽지 않게 표부터 바꿉니다. 배포가 끝날 때까지는 이전 코드가 바뀐 표를 읽으므로,
# 열이나 표를 지우는 변경은 그것을 쓰지 않는 코드를 먼저 배포한 뒤에 합니다.
case " $* " in
  *' --dry-run '*) ;;
  *) node scripts/wrangler-d1.mjs migrations apply chaen ;;
esac
exec env \
  -u PASSWORD_PEPPER \
  -u BETTER_AUTH_SECRET \
  NEXT_PUBLIC_SITE_URL=https://chaen.work \
  NEXT_PUBLIC_FILES_BASE_URL=https://files.chaen.work \
  npx cf deploy "$@"
