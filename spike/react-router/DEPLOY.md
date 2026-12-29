# 배포 체크리스트

chaen.work를 Vercel에서 Cloudflare로 옮기는 순서입니다. 위에서부터 차례로 하고, 앞 단계가 끝나야 다음 단계가 됩니다.

```
1 준비 ─▶ 2 DNS 옮기기 ─▶ 3 비밀 키 만들기 ─▶ 4 리소스 만들기
                                                   │
   ┌───────────────────────────────────────────────┘
   ▼
5 글쓰기 멈추고 백업 ─▶ 6 데이터 넣기 ─▶ 7 비밀값 넣기 ─▶ 8 배포(주소 넘기기) ─▶ 9 확인
```

7번까지는 사이트가 그대로 Vercel에서 열립니다. 방문자가 바뀌는 순간은 8번 하나입니다. Vercel 프로젝트는 지우지 않고 남겨 두어 10번처럼 되돌릴 수 있게 합니다.

명령은 모두 `spike/react-router`에서 실행합니다.

## 1. 준비

- [ ] 도구 로그인 두 개. 배포는 `cf`, D1·R2·비밀값은 `wrangler`로 해서 둘 다 로그인합니다
  ```bash
  npx cf auth login
  npx wrangler login
  ```
- [ ] **서버 코드 크기 확인.** `pnpm run deploy --dry-run`의 `Total Upload`가 압축 후 3MB(3,072KiB) 아래여야 무료 플랜에 올라갑니다. 지금은 2,199KiB입니다. 큰 패키지를 더하면 여기서 다시 봅니다
- [ ] **회사 VPN을 끕니다.** VPN이 R2 업로드 주소(`*.r2.cloudflarestorage.com`)의 인증서를 바꿔 끼워 `wrangler d1 execute --file`과 파일 올리기가 `fetch failed`로 멈춥니다. 끌 수 없으면 명령 앞에 `NODE_OPTIONS=--use-system-ca`를 붙여 맥에 설치된 회사 인증서를 쓰게 합니다
- [ ] 이 셸에서 `source env.sh`를 했어도 괜찮습니다. `pnpm run deploy`가 로컬 주소(`127.0.0.1:4310`)를 배포용 주소로 덮어쓰고, 로컬용 가짜 비밀값을 지운 채 빌드합니다

## 2. chaen.work DNS를 Cloudflare로 옮기기

지금 DNS는 Vercel에 있습니다. Worker에 도메인을 붙이려면 Cloudflare가 chaen.work의 DNS를 맡아야 합니다.

- [ ] Cloudflare 대시보드 → **Add a domain** → `chaen.work`, Free 플랜
- [ ] Cloudflare가 읽어 온 레코드를 Vercel의 레코드와 **하나씩 맞춰 봅니다.** 메일(MX, SPF·DKIM TXT), 검색 콘솔 확인용 TXT가 빠지면 에러 없이 메일과 인증이 끊깁니다
- [ ] Vercel을 가리키는 레코드(`chaen.work`의 A, `www`의 CNAME 등)는 **DNS only(회색 구름)** 로 둡니다. 8번 전까지 사이트를 Vercel이 그대로 내보내게 하려는 것입니다
- [ ] 도메인을 산 곳(Vercel이면 Vercel의 Domains 설정)에서 네임서버를 Cloudflare가 알려 준 두 개로 바꿉니다
- [ ] Cloudflare에서 `chaen.work`가 **Active**가 되고, `https://chaen.work`가 지금처럼 열리는지 확인. 몇 분에서 하루까지 걸립니다

## 3. 비밀 키 두 개 만들기

`PASSWORD_PEPPER`와 `BETTER_AUTH_SECRET`은 Worker 비밀값과 비밀번호 관리자 **두 곳에** 둡니다. Worker 비밀값은 저장한 뒤 다시 볼 수 없어서, 사람이 꺼내 볼 수 있는 사본은 비밀번호 관리자 하나뿐입니다.

```
              ┌────────────────────────────┐
  만든 키 ──▶ │ ① 비밀번호 관리자 (지금)     │  사람이 꺼내 볼 수 있는 유일한 사본
              └────────────────────────────┘
              ┌────────────────────────────┐
         └──▶ │ ② Worker 비밀값 (7번에서)   │  Worker만 읽음. 사람은 다시 못 봄
              └────────────────────────────┘
```

| 키                   | 쓰는 곳                                    | 잃으면                                                                                     |
| -------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `PASSWORD_PEPPER`    | 방명록·댓글 비밀번호, 관리자 비밀번호 해시 | 저장된 비밀번호를 하나도 확인할 수 없습니다. 에러 없이 "비밀번호가 틀렸다"로만 보입니다    |
| `BETTER_AUTH_SECRET` | 관리자 세션 서명, OTP 비밀값 암호화        | 세션이 끊기고 등록한 OTP를 읽지 못해 관리자 로그인이 막힙니다(부록 "OTP를 다시 등록할 때") |

- [ ] `openssl rand -base64 32`로 하나 만들어 비밀번호 관리자에 저장
      | 항목 | 값 |
      | ---- | ------------------------------------------------------------------------------------- |
      | 이름 | `chaen PASSWORD_PEPPER (p1)` |
      | 메모 | 방명록·댓글·관리자 비밀번호 해시 키. 잃으면 비밀번호 확인 불가. 바꾸려면 코드 수정 필요 |
- [ ] 한 번 더 만들어 `chaen BETTER_AUTH_SECRET`으로 저장. 메모: 세션 서명, OTP 암호화
- [ ] 두 값이 **레포, `.env`, `env.sh`, 채팅, PR, DB 백업 폴더(`~/chaen-backup`)** 어디에도 없는지 확인. 레포는 공개이고, DB와 키가 함께 새면 키를 쓰는 의미가 없습니다

## 4. 리소스 만들기

- [ ] D1 만들기. 출력의 `database_id`를 아래 단계에서 `CHAEN_D1_ID`로 씁니다(비밀값은 아닙니다)
  ```bash
  npx wrangler d1 create chaen
  export CHAEN_D1_ID=<출력의 database_id>
  ```
- [ ] R2 버킷 두 개: `npx wrangler r2 bucket create chaen-public`, `npx wrangler r2 bucket create chaen-private`
- [ ] `chaen-public`에만 사용자 지정 도메인 `files.chaen.work` 연결(R2 → 버킷 → Settings → Custom Domains). `chaen-private`의 공개 주소(r2.dev 포함)는 꺼 둡니다
- [ ] **Images → Transformations**에서 `chaen.work` 영역을 켭니다. 끄면 사진관이 원본(긴 변 2400px)을 받습니다. 무료로 한 달 5,000개의 서로 다른 변환을 쓰고, 넘으면 요금 없이 변환이 실패해 원본을 받습니다
- [ ] 원격 D1에 표 만들기. `0001`~`0003` 세 개가 적용되는지 봅니다
  ```bash
  node scripts/wrangler-d1.mjs migrations apply chaen
  ```

KV(`ARTICLE_BODY`, 본문 HTML 캐시)는 만들지 않습니다. 첫 배포 때 `cf`가 만듭니다.

> 로컬 D1의 id는 `local-chaen`으로 고정입니다. 로컬 상태 파일 이름이 id에서 나와서, 설정 파일에 원격 id를 적으면 로컬 DB가 빈 DB로 바뀝니다. 그래서 원격 id는 `CHAEN_D1_ID`로만 넘기고, `scripts/wrangler-d1.mjs`와 `pnpm run deploy`가 이 값을 읽습니다.

## 5. 글쓰기 멈추고 최신 백업 받기

여기서 받은 백업이 Cloudflare로 가는 마지막 데이터입니다. 이후 Vercel 사이트에 쓴 글, 방명록, 댓글은 옮겨지지 않습니다.

- [ ] 관리자 화면에서 글·프로젝트·이력서·갤러리를 더 고치지 않습니다
- [ ] Supabase를 다시 백업합니다. `pg_dump`로 `schema.sql`, `data.sql`, 그리고 Storage 파일 폴더. 모두 `~/chaen-backup` 아래 새 폴더에 두고 `chmod -R go-rwx`
- [ ] 메인 사진 순서를 `photo-order.txt`(한 줄에 파일 이름 하나, 올린 시각 순)로 Storage 백업 폴더에 둡니다. 없으면 이름 순이 됩니다

## 6. 데이터 넣기

- [ ] Supabase 데이터를 D1용 SQL로 바꾸기. 출력 파일은 개인정보가 있어 레포 밖에만 씁니다. 백업에 없는 파일을 가리키는 주소가 있으면 멈춥니다
  ```bash
  node scripts/supabase-to-d1.mjs <schema.sql> <data.sql> ~/chaen-backup/<폴더>/d1-seed.sql \
    --files-base=https://files.chaen.work --files-dir=<Storage 백업 폴더>
  ```
- [ ] 원격 D1에 넣기: `node scripts/wrangler-d1.mjs execute chaen --file ~/chaen-backup/<폴더>/d1-seed.sql`

  > 원격 D1은 SQL 한 문장을 100KB까지 받습니다. 긴 글이 있으면 `statement too long: SQLITE_TOOBIG`으로 멈추고, 그 파일의 내용은 하나도 들어가지 않습니다. 그 문장의 `content`(JSON)에서 가장 긴 언어 값을 반으로 나눠 `INSERT`에 앞부분을 넣고, 이어서 `UPDATE … SET content = json_set(content, '$.<언어>', json_extract(content, '$.<언어>') || '<뒷부분>')`로 붙입니다. 문자열을 그냥 반으로 자르면 `json_valid` 검사에 걸립니다. 넣은 뒤 그 행을 읽어 원본 JSON과 같은지 비교합니다

- [ ] 파일 올리기: `node scripts/upload-files-to-r2.mjs <Storage 백업 폴더> --remote`
      | 백업 폴더 | 버킷 |
      | ------------------------------------------------ | --------------- |
      | article, project, photo | `chaen-public` |
      | resume의 attachments, images, thumbnails, videos | `chaen-public` |
      | resume의 나머지(pdf), gallery-private | `chaen-private` |
- [ ] 관리자 계정 만들기. 비밀번호(11자 이상)와 `PASSWORD_PEPPER`를 터미널에서 직접 입력합니다. 비밀번호는 비밀번호 관리자에 저장합니다
  ```bash
  node scripts/create-admin.mjs --email=<이메일> --remote
  ```

## 7. Worker 비밀값 넣기

값을 명령줄에 쓰면 셸 기록에 남습니다. 비밀번호 관리자에서 복사한 뒤 클립보드로 넘깁니다.

- [ ] `PASSWORD_PEPPER`를 복사하고 `pbpaste | npx wrangler secret put PASSWORD_PEPPER --name chaen`
- [ ] `BETTER_AUTH_SECRET`을 복사하고 `pbpaste | npx wrangler secret put BETTER_AUTH_SECRET --name chaen`
- [ ] 클립보드 비우기: `pbcopy < /dev/null`
- [ ] `PASSWORD_PEPPER_ID`는 넣지 않습니다. 비어 있으면 `p1`을 씁니다. 키를 바꿀 때만 씁니다
- [ ] 관리자 대시보드 검색 유입 그래프용 Search Console 값 세 개를 Vercel 환경 변수(또는 서비스 계정 JSON 키)에서 복사해 같은 방법으로 넣습니다
      | 이름 | 값 |
      | ------------------------------------ | -------------------------------------------------------------------- |
      | `GOOGLE_SEARCH_CONSOLE_CLIENT_EMAIL` | 서비스 계정 이메일(JSON 키의 `client_email`) |
      | `GOOGLE_SEARCH_CONSOLE_PRIVATE_KEY` | JSON 키의 `private_key`. 줄바꿈이 `\n` 글자여도 됩니다 |
      | `GOOGLE_SEARCH_CONSOLE_SITE_URL` | Vercel과 같은 값(`sc-domain:chaen.work` 같은 Search Console 속성 이름) |
- [ ] `npx wrangler secret list --name chaen`에 다섯 이름이 보이는지 확인(값은 보이지 않습니다)

> 다섯 값은 `cloudflare.config.ts`에 필수 비밀값으로 적혀 있어, 빠지면 배포가 멈춥니다. Search Console을 쓰지 않으려면 그 세 줄을 설정에서 지웁니다.

> `chaen` Worker가 아직 없으면 wrangler가 빈 Worker를 만들고 비밀값을 넣습니다. 8번 배포가 코드를 덮어쓰고 비밀값은 남습니다. 9번에서 비밀글이 열리는지로 한 번 더 확인합니다. 키 없이 배포하면 비밀번호를 쓰는 기능이 모두 에러로 멈춥니다. 조용히 약한 해시로 저장되지 않도록 일부러 그렇게 했습니다.

## 8. 배포하고 주소 넘기기

여기서 방문자가 Vercel에서 Cloudflare로 넘어갑니다.

- [ ] 시험 배포로 설정 확인: `pnpm run deploy --dry-run`. 바인딩 네 개(`ARTICLE_BODY`, `DB (chaen)`, `FILES_PRIVATE`, `FILES_PUBLIC`)가 보여야 합니다
- [ ] Cloudflare DNS에서 Vercel을 가리키는 `chaen.work` 레코드(A 또는 CNAME)를 지웁니다. 남아 있으면 Worker에 도메인을 붙이지 못합니다. **지우기 전에 값을 적어 둡니다.** 10번에서 되돌릴 때 그 값으로 다시 만듭니다(2026-12 기준 A `216.198.79.1`)
- [ ] 배포: `pnpm run deploy`. 도메인 `chaen.work`가 Worker에 붙습니다
- [ ] 지운 뒤 배포가 끝날 때까지 1~2분 동안 사이트가 열리지 않습니다
- [ ] `www.chaen.work`를 쓰고 있었다면 Cloudflare Redirect Rules로 `https://chaen.work`로 넘깁니다. 로그인을 받는 주소가 `chaen.work`와 `127.0.0.1:4310`뿐이라(`src/shared/lib/auth/auth.ts`의 `ALLOWED_HOSTS`) www에서 열면 관리자 로그인이 거절됩니다

## 9. 배포 후 확인

**관리자**

- [ ] `https://chaen.work/admin/login`에서 로그인하면 OTP 앱 등록 화면이 나옵니다. 비밀값을 OTP 앱에 넣고, **예비 코드 10개를 비밀번호 관리자에 저장**한 뒤 첫 코드를 입력합니다
- [ ] 로그아웃 후 다시 로그인해 OTP 코드를 묻는지 확인

**검색 유입 그래프**

- [ ] Search Console에 `https://chaen.work/sitemap.xml`을 제출합니다. Vercel 시절 사이트맵은 `chaen.vercel.app` 주소였습니다
- [ ] 관리자 대시보드(`/admin`)의 검색 유입 그래프가 Vercel 사이트와 같은 숫자인지. "설정 안 됨"이면 Search Console 값이 빠진 것이고, 에러 문구가 보이면 Google이 준 메시지입니다(키 형식, 서비스 계정 권한 등)

**비밀 키와 CPU 시간**

- [ ] 방명록에 테스트 비밀글을 쓰고 그 비밀번호로 열기. 열리면 `PASSWORD_PEPPER`가 들어간 것입니다
- [ ] 대시보드 Workers → chaen → Metrics에서 댓글·방명록 쓰기 요청의 CPU 시간이 무료 한도(10ms) 안인지. 로컬 측정은 해시 4~6ms였습니다
- [ ] Supabase 시절 비밀번호(약 20ms)를 확인하는 요청이 통과하는지. 실패하면 유료 플랜($5)을 검토합니다

**파일**

- [ ] 홈 사진 순서가 Vercel 사이트와 같은지. 지금 시험 앱의 홈(`app/routes/home.tsx`)은 3D 장면을 옮기기 전 임시 화면이라, 홈을 옮긴 뒤에 봅니다
- [ ] 이력서 PDF가 내려받아지고, `https://files.chaen.work/resume/pdf/...`는 404인지
- [ ] 글·프로젝트 본문 이미지가 `files.chaen.work`에서 오는지

**공개 화면 캐시**

- [ ] 로그아웃한 창에서 글 목록을 두 번 열어 응답 헤더 `X-Spike-Cache`가 `HIT`인지
- [ ] 관리자로 글 공개 여부를 바꾼 뒤, 로그아웃한 창에서 같은 목록이 `MISS`로 바로 바뀐 내용을 보여 주는지
- [ ] 한국 밖 지역에서 캐시가 맞을 때 응답 시간 재기. 번호를 읽으러 D1까지 다녀오는 시간이 더해집니다

**갤러리**

- [ ] 사진관에서 사진 하나의 주소가 `/cdn-cgi/image/...`로 `200`과 작은 용량으로 오는지
- [ ] 초대 링크(`/ko/gallery/invite/{코드}`)로 들어가 입장권 쿠키가 생기고 그 관의 작품이 보이는지. 쿠키는 `Secure`라 https에서만 심깁니다
- [ ] 관리자 갤러리에서 사진 한 장을 "코드로만 보기"로 옮긴 뒤, `files.chaen.work`의 원래 주소가 404인지

## 10. 되돌리기

Vercel 프로젝트를 남겨 두었다면 DNS만 바꾸면 됩니다.

1. Workers → chaen → Settings → Domains에서 `chaen.work`를 뗍니다
2. Cloudflare DNS에 8번에서 적어 둔 Vercel 레코드를 DNS only로 다시 만듭니다

되돌린 뒤에는 Cloudflare에 쓰인 글·방명록·댓글이 Vercel 쪽에 없습니다. 일주일쯤 문제가 없으면 Vercel 프로젝트에서 도메인을 뗍니다.

## 11. 자동 배포와 PR 미리보기

첫 배포 뒤에는 Cloudflare의 Workers Builds가 GitHub의 push를 받아 대신 배포합니다. 1~8번은 처음부터 다시 만들 때만 씁니다.

```
main에 머지 ─▶ DB 마이그레이션 ─▶ 빌드 ─▶ chaen.work
PR에 push   ─▶ 미리보기 DB 마이그레이션 ─▶ 빌드 ─▶ workers.dev 주소를 PR 댓글로
```

|               | 운영                            | 미리보기                                                             |
| ------------- | ------------------------------- | -------------------------------------------------------------------- |
| 명령          | `scripts/deploy.sh`             | `scripts/preview.sh`                                                 |
| D1            | `chaen`                         | `chaen-preview`                                                      |
| R2            | `chaen-public`, `chaen-private` | `chaen-preview-public`, `chaen-preview-private`                      |
| 비밀 키       | 3번에서 만든 값                 | 운영과 다른 임의 값. 잃어도 되는 값이라 따로 보관하지 않습니다       |
| 연습 화면     | 없음                            | 있음. 갤러리 방은 `/ko/test/gallery-room?hall=commission`에서 봅니다 |
| 관리자 로그인 | 됨                              | 안 됨. 허용한 주소가 아닙니다                                        |

- [ ] **`main`에 머지하면 바로 배포됩니다.** 머지하기 전에 새 비밀값이 필요한지 봅니다. 필요하면 7번처럼 먼저 넣습니다. `cloudflare.config.ts`에 적은 비밀값이 Worker에 없으면 배포가 멈춥니다
- [ ] 표나 열을 지우는 마이그레이션은 그것을 쓰지 않는 코드를 먼저 배포한 뒤, 다음 PR에서 합니다
- [ ] 미리보기 주소는 아는 사람이면 누구나 엽니다. 미리보기 DB와 버킷에 실제 데이터를 넣지 않습니다

연결 설정은 Cloudflare 대시보드의 Workers → chaen → Settings → Build에 있습니다. `CHAEN_D1_ID`는 운영 빌드 변수로 넣어 둡니다.

되돌릴 때는 `npx wrangler rollback --name chaen`을 쓰거나, 문제의 커밋을 되돌리는 PR을 머지합니다. DB 마이그레이션은 되돌아가지 않습니다.

## 부록

### 사무실 프린터에 회사별 PDF 등록하기 (선택)

공개 이력서와 별도로 운영합니다. 설정이 없어도 배포할 수 있고, 이때 회사 코드로는 어떤 파일도 열리지 않습니다.
운영 파일과 코드 목록은 공개 주소를 끈 R2 `chaen-private`에만 둡니다. PR 미리보기에는 가짜 문서와 테스트 코드만 씁니다.

1. 회사마다 비밀번호 관리자로 영문 대소문자와 숫자를 섞어 무작위 코드 24자를 발급합니다. 회사 이름처럼 추측하기 쉬운 값은 피합니다. 코드 형식은 영문, 숫자, `-`, `_` 16~64자이며 대소문자를 구분합니다.
2. 맥에서 코드를 복사하고 아래 명령을 실행합니다. 명령 기록과 출력에는 코드 원문이 남지 않습니다.

   ```sh
   pbpaste | node -e "const code = require('node:fs').readFileSync(0, 'utf8').trim(); console.log(require('node:crypto').createHash('sha256').update(code).digest('hex'))"
   ```

3. R2에 `office/v1-ko.pdf`처럼 PDF를 먼저 올립니다. 파일명은 영문·숫자·하이픈·밑줄 1~100자에 `.pdf`를 붙이고 Content-Type을 `application/pdf`로 지정합니다.
4. 같은 버킷의 `office/documents.json`에 아래 예시의 키를 2번에서 얻은 소문자 64자리 해시로 바꿔 넣습니다. 기존 항목은 유지하고 새 항목을 추가합니다. 목록은 최대 64 KiB입니다. 항목 형식이 하나라도 잘못되면 모든 코드의 열람을 막습니다.

   ```json
   {
     "<코드의 SHA-256 해시>": "v1-ko.pdf"
   }
   ```

5. 코드는 해당 회사에만 전달합니다. 회수할 때는 목록에서 그 항목을 삭제합니다. 매 요청마다 목록을 확인하므로 재배포가 필요 없습니다. 이미 내려받은 파일은 회수되지 않습니다.

### `PASSWORD_PEPPER`가 하는 일

```
방문자 비밀번호 "1234"
        │
        ▼
HMAC(PASSWORD_PEPPER, "1234")   ← 키를 모르면 이 단계를 재현할 수 없음
        │
        ▼
scrypt(..., salt, N=2^12)
        │
        ▼
D1에 저장: v2:p1:{salt}:{결과}
```

DB만 새면 공격자는 비밀번호를 대입해 볼 수 없습니다. 키가 없어서 첫 단계부터 막힙니다.

### `PASSWORD_PEPPER`를 바꿀 때

새었다고 의심될 때만 바꿉니다. 그냥 덮어쓰면 기존 `v2:p1` 해시가 전부 확인 불가가 됩니다. 지금 코드는 키 이름이 다른 해시를 통과시키지 않습니다.

1. 새 키를 만들어 비밀번호 관리자에 `p2`로 저장
2. 코드 수정: 옛 키도 읽도록 `PASSWORD_PEPPER_OLD`를 추가(아직 없음)
3. Worker에 `PASSWORD_PEPPER`=새 키, `PASSWORD_PEPPER_ID`=`p2`, `PASSWORD_PEPPER_OLD`=옛 키
4. 방문자가 비밀번호를 확인할 때마다 `p1` 해시가 `p2`로 바뀜
5. 충분히 지나면 `PASSWORD_PEPPER_OLD` 제거

### OTP를 다시 등록할 때

`BETTER_AUTH_SECRET`을 잃었거나 바꿨으면 등록한 OTP를 읽지 못합니다. D1에서 OTP 행을 지우고 다시 로그인해 등록합니다.

```bash
node scripts/wrangler-d1.mjs execute chaen --command "DELETE FROM auth_two_factors; UPDATE auth_users SET two_factor_enabled = 0"
```
