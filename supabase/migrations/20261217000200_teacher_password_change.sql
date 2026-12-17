-- 선생님 계정은 관리 담당자가 대시보드에서 직접 만들고(공개 가입 없음),
-- 선생님은 첫 로그인 때 자기 비밀번호로 바꿔야 상담 신청을 볼 수 있다.
--
-- 비밀번호 변경 전에는 화면뿐 아니라 DB(RLS)에서도 신청 조회가 막힌다.
-- is_admin()이 "등록됨 + 비밀번호 변경 완료"일 때만 true를 돌려주기 때문이다.

alter table public.admin_users add column if not exists password_changed_at timestamptz;

-- 등록된 선생님인지(비밀번호 변경 여부와 무관). 내부에서만 쓴다.
create or replace function public.is_registered_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
$$;

-- 모든 RLS 정책과 교사용 함수가 쓰는 판정: 등록 + 비밀번호 변경 완료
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
      where a.user_id = auth.uid() and a.password_changed_at is not null
    )
$$;

-- 화면 분기용: none(선생님 아님) / needs_password_change / ok
create or replace function public.get_admin_status()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not public.is_registered_teacher() then 'none'
    when public.is_admin() then 'ok'
    else 'needs_password_change'
  end
$$;

-- 비밀번호를 바꾼 직후 화면이 호출한다.
create or replace function public.mark_password_changed()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_registered_teacher() then
    raise exception using errcode = '42501', message = 'teacher_required';
  end if;
  update public.admin_users set password_changed_at = now() where user_id = auth.uid();
end;
$$;

revoke all on function public.is_registered_teacher() from public, anon, authenticated;
revoke all on function public.get_admin_status() from public, anon;
revoke all on function public.mark_password_changed() from public, anon;
grant execute on function public.get_admin_status() to authenticated;
grant execute on function public.mark_password_changed() to authenticated;
