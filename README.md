# 보인고 상담실 (boin_reservation)

학생은 포스터 QR로 로그인 없이 상담을 신청하고, 선생님은 주소와 계정만으로 어디서나 신청을 확인·관리하는 사이트입니다.

## 사이트 주소

| 구분 | 주소 |
|---|---|
| 👩‍🎓 **학생용** (상담 신청 · 신청번호로 상태 확인) | **https://boin-reservation.vercel.app** |
| 👩‍🏫 **선생님용** (신청 관리 · 상담 시간 · 설정) | **https://boin-reservation.vercel.app/admin** |

- 포스터 QR은 학생용 주소로 만듭니다(선생님 화면 → 설정 → QR 코드 내려받기).
- 학생이 신청번호로 상태를 보는 화면(`/status`)은 학생용 페이지 안의 "신청번호로 확인하기" 링크로 들어갑니다.
- 선생님용 주소 하나로 **상담 선생님**과 **관리 담당자**가 함께 로그인합니다(아이디 + 비밀번호). 관리 담당자는 계정만 관리하고 상담 내용은 볼 수 없습니다([계정 만들기·테스트·인계](docs/account-setup.md)).

- 스택: Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, RLS, pg_cron) · Vercel
- 선생님용 사용 안내: [docs/teacher-guide.md](docs/teacher-guide.md)

## 요구사항 대응표

| 요구사항 | 구현 |
|---|---|
| QR → 앱·로그인 없이 신청 | `/` 정적 페이지, 학생은 계정 없음 |
| 이름 · 학년/반 · 희망 일시(선택지) · 주제(선택) · 하고 싶은 말(선택) | `components/request-form.tsx` |
| 완료 화면에 신청번호 + 긴급 안내(Wee Class / 1388 / 109) | 무작위 8자리 신청번호, `tel:` 링크 |
| 학생은 남의 신청을 못 봄 | 테이블 직접 접근 차단, 함수 4개만 공개 (아래 보안 구조) |
| 선생님: 설치 없이 주소 + 비밀번호(또는 구글) | 아이디 로그인, 관리 담당자가 사이트의 **계정 관리**에서 계정 생성·비밀번호 변경([docs/account-setup.md](docs/account-setup.md)) |
| 최신순 목록 · 상세 · 상태 3단계 · 메모 · 날짜/안 읽음 필터 · 삭제 | `components/admin/requests-panel.tsx` |
| 새 신청 이메일 알림 | `app/api/requests/route.ts` → Resend. 메일엔 학생 정보 없이 링크만 |
| 완료 건 자동 삭제 / 일괄 삭제 | `pg_cron` 매일 03:00 KST, 보관 기간은 설정에서 변경 / 일괄 삭제 버튼 |
| 상담 가능 요일·시간 설정 | `상담 시간` 탭: 월~금 × 10~17시 시작 1시간 칸을 눌러 켜고 끄기(한 칸 1명), 휴무일 |
| 신청번호로 상태 보기 | `/status` |
| 장난 신청 막기 | **보류(설계 검토 중)** |

## 보안 구조

- 학생(anon 키)은 어떤 테이블도 직접 읽거나 쓰지 못합니다. 실행 가능한 함수는 `get_public_settings`, `get_available_slots`, `create_request`, `get_request_status` 네 개뿐입니다.
- `get_request_status`는 신청번호가 정확히 맞을 때 **상태와 희망 일시만** 돌려줍니다. 신청번호는 혼동 문자를 뺀 31자 × 8자리(약 8,500억 가지)라 순서대로 대입해 남의 신청을 찾을 수 없습니다.
- 로그인만으로는 권한이 없습니다. `admin_users`에 **상담 선생님** 역할로 등록된 계정만 상담 데이터 RLS를 통과합니다. **관리 담당자** 역할은 상담 데이터를 볼 수 없습니다.
- 계정 생성·비밀번호 변경·삭제는 서버(`/api/admin/accounts`)만 Supabase secret key로 처리합니다. 서버는 요청자의 로그인 토큰으로 DB에서 '관리 담당자'인지 확인한 뒤에만 동작합니다. secret key는 Vercel 서버 환경변수에만 있습니다.
- 선생님도 학생이 쓴 내용(이름·학년·내용 등)은 수정할 수 없고 상태·메모·읽음 표시만 바꿀 수 있습니다(컬럼 단위 권한).
- 같은 시간 칸에 동시에 신청이 몰려도 advisory lock으로 정원을 넘지 않습니다.
- 모든 페이지에 `noindex`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`를 적용합니다.

## 설정 순서

### 1. Supabase
1. 새 프로젝트 생성, Region은 **Northeast Asia (Seoul)**.
2. SQL Editor에서 `supabase/migrations/` 파일을 이름 순서대로 실행합니다.
3. 공개 가입을 끄고, 첫 관리 담당자 계정 등록과 `SUPABASE_SECRET_KEY` 설정을 합니다: [계정 만들기·테스트·인계](docs/account-setup.md).
4. (선택) 구글 로그인: Authentication → Providers → Google 설정 후 `NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN=true`. 구글 로그인 계정도 위 SQL로 등록해야 들어올 수 있습니다.
5. Authentication → URL Configuration의 Site URL을 배포 주소로 설정합니다.
6. 기본 시간표(월~금 10~17시 시작, 40칸)는 마이그레이션이 넣어 둡니다. 선생님 화면 **상담 시간** 탭에서 안 되는 칸만 끄면 됩니다.

### 2. 환경변수
`.env.local.example` 참고. `NEXT_PUBLIC_` 값만 브라우저에 공개되며, 메일 키(`RESEND_API_KEY`)는 서버 전용입니다. `service_role` 키는 이 프로젝트에서 쓰지 않습니다.

### 3. 로컬 실행
```bash
npm install
npm run dev
```
Supabase 값이 없으면 학생 화면은 미리보기 모드(가짜 시간표)로 열립니다.

### 4. 검사
```bash
npm run check      # 타입 검사 + 빌드
npm run test:db    # 로컬 Postgres에 마이그레이션 적용 후 보안 테스트
```

### 5. Vercel 배포
GitHub 저장소를 Vercel에 연결하고 환경변수를 넣으면 `main` push마다 자동 배포됩니다.

## 운영 시 알아 둘 것
- Supabase 무료 요금제는 약 1주일간 활동이 없으면 프로젝트가 일시정지됩니다. 선생님께 고지하고(선생님 화면 설정 탭과 안내서에 적어 둠), 정지되면 90일 안에 대시보드에서 **Resume project**로 되살립니다.
- 정지 가능성을 줄이려고 Vercel Schedules가 하루 4번 `/api/cron/keep-alive`를 불러 공개 정보(설정·신청 가능 시간)만 읽습니다. Vercel에 `CRON_SECRET`(16자 이상, Sensitive)이 있어야 동작합니다. 정지를 100% 막는 보장은 아니므로 Supabase 경고 메일도 확인합니다.
- **운영을 끝낼 때**는 `vercel.json`의 `schedules`를 지우고 상담 데이터를 삭제합니다. 그러지 않으면 DB가 계속 켜져 있습니다.

## 이 프로젝트의 한계 (알고 쓰기)
- **관리 담당자(개발자)는 사이트에서는 상담 내용을 볼 수 없지만, Supabase 프로젝트 소유자라서 대시보드로는 상담 데이터에 접근할 수 있습니다.** 역할 분리는 사이트 경로만 막을 뿐, 이 접근은 막지 못합니다.
- **첫 로그인 비밀번호 변경을 강제하지 않습니다(운영 편의를 위한 결정).** 관리 담당자가 정한 비밀번호를 선생님이 바꾸지 않으면, 관리 담당자와 비밀번호를 전달받은 사람도 계속 선생님 계정으로 로그인할 수 있습니다. 인계 후 선생님이 **설정 → 비밀번호 변경**에서 직접 바꾸도록 안내합니다. 단기(일회용) 운영을 전제로 감수한 한계입니다.
- 서버에 Supabase secret key가 있으므로, 계정 관리 API에 결함이 생기면 영향이 큽니다. 기능을 최소화하고 권한 확인을 DB 기준으로 하지만 위험이 0은 아닙니다.
