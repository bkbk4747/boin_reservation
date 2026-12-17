# 계정 만들기 · 테스트 · 인계 (관리 담당자용)

## 역할 두 가지

| 역할 | 누가 | 할 수 있는 것 | 할 수 없는 것 |
|---|---|---|---|
| **관리 담당자** | 사이트를 만든 사람(예: 아이디 `admin`) | 계정 생성 · 비밀번호 바꾸기 · 아이디 변경 · 삭제 | 상담 신청·상담 시간 보기/수정 (DB가 막음) |
| **상담 선생님** | 상담 선생님(예: 아이디 `boinreservation`) | 상담 신청 확인·처리, 상담 시간, 설정, 본인 비밀번호 변경 | 다른 계정 관리 |

- 첫 로그인 비밀번호 변경은 **강제하지 않습니다.** 계정 관리에서 정한 비밀번호로 바로 로그인합니다. 각자 언제든 비밀번호를 바꿀 수 있습니다(선생님: 설정 탭, 관리 담당자: 내 비밀번호 탭).
- 로그인은 **아이디 + 비밀번호**입니다. 내부적으로는 `아이디@boin-reservation.vercel.app` 이메일로 저장됩니다(메일은 오가지 않음).
- 공개 가입은 없습니다. 계정은 관리 담당자가 선생님 화면(`/admin`)의 **계정 관리**에서 만듭니다.

## 처음 한 번만 (Supabase · Vercel 대시보드)
1. **공개 가입 막기**: Supabase → 프로젝트 **boin_reservation** → **Authentication → Sign In / Providers** → **Allow new users to sign up** 끄기.
2. **첫 관리 담당자 계정 만들기**: **Authentication → Users → Add user → Create new user**
   - Email: `admin@boin-reservation.vercel.app` (아이디 `admin`)
   - Password: 비밀번호(12자 이상), **Auto Confirm User** 체크
3. **관리 담당자로 등록** (SQL Editor):
   ```sql
   insert into public.admin_users (user_id, role)
   select id, 'manager' from auth.users where email = 'admin@boin-reservation.vercel.app'
   on conflict (user_id) do update set role = 'manager';
   ```
4. **서버 관리자 키 넣기**: Supabase **Project Settings → API Keys**에서 **secret key** 복사
   → Vercel 프로젝트 **boin-reservation → Settings → Environment Variables**
   → 이름 `SUPABASE_SECRET_KEY`, 종류 **Sensitive**, 환경 Production(필요하면 Preview도) → 저장 → **Redeploy**.
   - 이 키는 DB 전체 권한이 있습니다. 채팅·코드·GitHub에 절대 올리지 마세요. 새면 Supabase에서 키를 폐기하고 새로 만듭니다.

## 이후는 전부 사이트에서
1. `/admin`에 `admin`으로 로그인(원하면 '내 비밀번호'에서 변경)
2. **계정 관리 → 새 계정 만들기**: 역할 **상담 선생님**, 아이디 `boinreservation`, 비밀번호
3. 테스트: 로그아웃 → `boinreservation`으로 로그인 → 상담 시간 등록 → 학생 화면에서 테스트 신청 → 선생님 화면 기능 확인
4. 테스트 신청 정리: 선생님 화면에서 테스트 신청을 하나씩 삭제(또는 SQL Editor에서 `delete from public.requests;` — 실제 운영 전 1회만)
5. 인계: `admin`으로 로그인 → 계정 관리 → `boinreservation` **비밀번호 바꾸기**(인계용 비밀번호) → 선생님께 주소·아이디·비밀번호 직접 전달
6. 선생님께 **설정 → 비밀번호 변경**에서 본인만 아는 비밀번호로 바꾸시도록 안내(선생님이 직접 입력. 학생은 비밀번호를 보거나 입력하지 않음)

## 선생님이 비밀번호를 잊었을 때
관리 담당자가 **계정 관리 → 비밀번호 바꾸기** → 새 비밀번호 전달. 이후 선생님이 설정 탭에서 다시 바꾸시길 권합니다.

## 안전장치
- 자기 계정은 계정 관리에서 삭제·비밀번호 바꾸기·아이디 변경 불가(내 비밀번호는 '내 비밀번호' 탭에서)
- 마지막 관리 담당자는 삭제 불가
- 계정 관리 API는 요청자가 DB에서 '관리 담당자'로 확인될 때만 동작하고, 등록된 계정만 다룸
- 학생 계정(관리 담당자의 동생 포함)은 절대 **상담 선생님** 역할로 만들지 않습니다.
