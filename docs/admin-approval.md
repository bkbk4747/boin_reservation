# 선생님 가입 승인 절차 (관리 담당자용)

선생님이 `/admin`에서 **선생님 가입**을 하면 계정만 생기고, 승인 전에는 "승인을 기다리고 있어요" 화면만 보입니다.
승인 전 계정은 DB 권한(RLS) 때문에 신청 목록·설정을 전혀 볼 수 없습니다.

승인은 Supabase 대시보드 → 프로젝트 **boin_reservation** → **SQL Editor**에서 합니다.

## 1. 가입 대기 목록 보기
```sql
select u.email, u.raw_user_meta_data ->> 'name' as name, u.created_at
from auth.users u
left join public.admin_users a on a.user_id = u.id
where a.user_id is null
order by u.created_at desc;
```

## 2. 승인하기
본인 확인(상담 선생님께 직접 연락해 그 이메일로 가입한 게 맞는지)을 **먼저** 한 뒤 실행합니다.
```sql
insert into public.admin_users (user_id)
select id from auth.users where email = '선생님@이메일'
on conflict do nothing;
```
선생님이 화면에서 **승인됐는지 다시 확인**을 누르면 바로 이용할 수 있습니다.

## 3. 승인된 선생님 목록
```sql
select u.email, u.raw_user_meta_data ->> 'name' as name, a.created_at as approved_at
from public.admin_users a
join auth.users u on u.id = a.user_id;
```

## 4. 권한 해제 / 거절
```sql
-- 권한만 해제 (계정은 남음)
delete from public.admin_users
where user_id = (select id from auth.users where email = '선생님@이메일');
```
가입 자체를 거절·삭제하려면 **Authentication → Users**에서 해당 사용자 → **Delete user**.

## 주의
- 학생(관리 담당자 본인 포함)이 가입한 계정은 **절대 승인하지 않습니다.** 승인되면 모든 상담 내용을 볼 수 있습니다.
- 이메일 확인을 꺼 둔 경우, 가입 이메일이 진짜 그 사람 것인지 시스템이 확인하지 않습니다. 그래서 승인 전 본인 확인이 꼭 필요합니다.
