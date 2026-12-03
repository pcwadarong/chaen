#!/bin/bash
# 프로덕션 빌드 + 모의 Supabase 로 앱을 띄운다. 실제 Supabase 에는 쓰지 않는다.
#   REPO=<작업 폴더> bash serve.sh            (SKIP=1 이면 빌드를 건너뛴다)
#   포트: APP_PORT(기본 3300), MOCK_PORT(기본 54999). 다른 작업 폴더를 동시에 띄울 땐 둘 다 바꾼다
set -e
H="$(cd "$(dirname "$0")" && pwd)"; REPO="${REPO:?REPO=<chaen 작업 폴더>}"; APP_PORT=${APP_PORT:-3300}; MOCK_PORT=${MOCK_PORT:-54999}; LOG=${LOG_DIR:-/tmp/baked-room}; mkdir -p "$LOG"
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:$MOCK_PORT NEXT_PUBLIC_SUPABASE_ANON_KEY=fake-anon SUPABASE_SERVICE_ROLE_KEY=fake-service SUPABASE_ADMIN_USER_ID=admin-1 NEXT_PUBLIC_SITE_URL=http://localhost:$APP_PORT
lsof -ti tcp:$MOCK_PORT | xargs kill 2>/dev/null || true; lsof -ti tcp:$APP_PORT | xargs kill 2>/dev/null || true; sleep 1
(MOCK_PORT=$MOCK_PORT nohup node "$H/mock.mjs" >"$LOG/mock.log" 2>&1 &); sleep 1
cd "$REPO"
[ -n "$SKIP" ] || { pnpm build > "$LOG/build.log" 2>&1 || { tail -15 "$LOG/build.log"; exit 1; }; }
(nohup npx next start -p $APP_PORT > "$LOG/next.log" 2>&1 &); sleep 5; echo "http://localhost:$APP_PORT"
