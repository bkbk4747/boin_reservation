-- 첫 로그인 비밀번호 변경 강제를 없앤다(운영자 결정, 2026-12-17).
-- 관리 담당자가 계정 관리에서 정한 비밀번호로 바로 쓸 수 있다.
-- 비밀번호는 각자 '설정 → 비밀번호 변경'(관리 담당자는 '내 비밀번호')에서 언제든 바꿀 수 있다.
-- password_changed_at 컬럼과 mark_password_changed()는 기록용으로 남겨 두지만 권한 판단에는 쓰지 않는다.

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
    )
$$;

-- none / teacher / manager
create or replace function public.get_admin_status()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(a.role, 'none')
  from (select 1) as one
  left join public.admin_users a on a.user_id = auth.uid()
$$;

revoke all on function public.get_admin_status() from public, anon;
grant execute on function public.get_admin_status() to authenticated;
