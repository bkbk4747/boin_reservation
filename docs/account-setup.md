# 선생님 계정 만들기 · 테스트 · 인계 (관리 담당자용)

## 아이디 로그인 방식
Supabase는 이메일로만 로그인하므로, 선생님 **아이디**를 내부용 이메일로 바꿔 씁니다.

| 선생님이 입력하는 아이디 | Supabase에 만들 이메일 |
|---|---|
| `boinreservation` | `boinreservation@boin-reservation.vercel.app` |

- 이 주소로 메일이 오가지 않습니다. 그래서 계정을 만들 때 **Auto Confirm User**를 꼭 체크합니다.
- 아이디는 영문 소문자·숫자·`.`·`_`·`-` 3~40자입니다. 로그인 화면에 이메일(`@` 포함)을 넣으면 그대로 이메일로 로그인합니다.

공개 가입은 없습니다. 관리 담당자가 Supabase 대시보드에서 계정을 직접 만들고,
선생님은 **첫 로그인 때 반드시 자기 비밀번호로 바꿔야** 상담 신청을 볼 수 있습니다.
(비밀번호를 바꾸기 전에는 화면뿐 아니라 DB 권한(RLS)이 신청 조회를 막습니다.)

## 0. 처음 한 번: 공개 가입 막기
Supabase 대시보드 → 프로젝트 **boin_reservation** → **Authentication → Sign In / Providers**
→ **Allow new users to sign up** 끄기 → 저장.
(끄지 않으면 사이트에 가입 버튼이 없어도 API로 계정을 만들 수는 있습니다. 그 계정은 아무것도 못 보지만 깔끔하게 막아 둡니다.)

## 1. 계정 만들기
1. **Authentication → Users → Add user → Create new user**
2. Email에 `boinreservation@boin-reservation.vercel.app`, 임시 비밀번호(12자 이상 무작위) 입력, **Auto Confirm User** 체크 → 생성
3. SQL Editor에서 선생님으로 등록합니다.
   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'boinreservation@boin-reservation.vercel.app'
   on conflict do nothing;
   ```

## 2. 관리 담당자가 먼저 테스트
1. `/admin`에서 아이디 `boinreservation`과 임시 비밀번호로 로그인 → 비밀번호 변경 화면이 나오는지 확인 → 테스트용 비밀번호로 변경
2. 상담 시간 등록 → 학생 화면(`/`)에서 테스트 신청 → 신청번호로 `/status` 조회
3. 선생님 화면에서 목록·상세·상태 변경·메모·필터·삭제 확인

## 3. 선생님께 인계
1. 선생님 화면 **설정 → 비밀번호 변경**에서 인계용 임시 비밀번호로 바꿉니다.
2. SQL Editor에서 테스트 데이터를 지우고, 다음 로그인 때 비밀번호 변경을 다시 강제합니다.
   ```sql
   -- 테스트로 넣은 신청 전부 삭제 (실제 운영 전 1회만!)
   delete from public.requests;
   -- 다음 로그인 때 비밀번호 변경 강제
   update public.admin_users set password_changed_at = null;
   ```
3. 선생님용 주소(https://boin-reservation.vercel.app/admin), 아이디 `boinreservation`, 임시 비밀번호를 선생님께 **직접** 전달합니다.
4. 선생님이 첫 로그인에서 자기 비밀번호로 바꾸면 끝입니다.

## 비밀번호를 잊었을 때
같은 SQL로 `password_changed_at`을 비우는 것만으로는 비밀번호가 바뀌지 않습니다.
Supabase 기본 메일은 팀 멤버에게만 가므로 재설정 메일도 선생님께 가지 않습니다.
가장 확실한 방법: **Authentication → Users**에서 계정 삭제 → 1번부터 다시 (신청 데이터는 그대로 남습니다).

## 권한 해제
```sql
delete from public.admin_users
where user_id = (select id from auth.users where email = 'boinreservation@boin-reservation.vercel.app');
```

## 주의
- 학생(관리 담당자의 동생 포함) 계정은 절대 등록하지 않습니다. 등록되면 모든 상담 내용을 볼 수 있습니다.
- '변경 완료' 표시는 비밀번호 변경 직후 화면이 남깁니다. 선생님 본인이 API를 직접 호출해 비밀번호를 안 바꾸고 표시만 남길 수도 있지만, 본인 계정에만 영향이 있어 허용합니다.
