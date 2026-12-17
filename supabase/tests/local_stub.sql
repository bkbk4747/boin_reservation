-- 로컬 Postgres에서 Supabase 환경을 흉내 내는 최소 스텁 (테스트 전용, 배포 X)
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
create schema extensions;
grant usage on schema public, extensions to anon, authenticated;
