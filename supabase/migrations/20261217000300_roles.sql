-- 역할 분리
--   teacher(상담 선생님): 상담 신청·상담 시간·설정을 다룬다.
--   manager(관리 담당자): 선생님 화면의 '계정 관리'에서 계정만 다룬다. 상담 데이터는 볼 수 없다.
-- 두 역할 모두 첫 로그인 때 비밀번호를 바꿔야 권한이 열린다.
--
-- 계정 생성·비밀번호 초기화·삭제는 Supabase Auth 관리자 API가 필요하므로
-- 서버(app/api/admin/accounts)가 secret key로 처리한다. 서버는 요청자의 로그인 토큰으로
-- get_admin_status()를 불러 'manager'일 때만 작업한다.

alter table public.admin_users
  add column if not exists role text not null default 'teacher'
  check (role in ('teacher', 'manager'));

-- 상담 데이터 접근 판정(모든 RLS 정책이 사용): 상담 선생님 + 비밀번호 변경 완료
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (
      select 1 from public.admin_users a
      where a.user_id = auth.uid()
        and a.role = 'teacher'
        and a.password_changed_at is not null
    )
$$;

-- 화면·서버 분기용: none / needs_password_change / teacher / manager
create or replace function public.get_admin_status()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when a.user_id is null then 'none'
    when a.password_changed_at is null then 'needs_password_change'
    else a.role
  end
  from (select 1) as one
  left join public.admin_users a on a.user_id = auth.uid()
$$;

revoke all on function public.get_admin_status() from public, anon;
grant execute on function public.get_admin_status() to authenticated;
