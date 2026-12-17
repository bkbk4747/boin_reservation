-- 보인고 상담실 신청 시스템: 테이블, RLS, 학생용·교사용 함수
--
-- 보안 원칙
-- 1) 학생(anon)은 어떤 테이블도 직접 읽거나 쓰지 못한다. 아래 함수 4개만 실행할 수 있다.
--    get_public_settings / get_available_slots / create_request / get_request_status
-- 2) 교사는 로그인만으로는 부족하고 admin_users에 등록돼 있어야 RLS를 통과한다.
-- 3) 신청번호는 무작위 8자리라 순서대로 대입해 남의 신청을 조회할 수 없다.
--    조회 결과에는 상태와 희망 일시만 있고 이름·주제·내용은 없다.

create extension if not exists pgcrypto with schema extensions;

-- ─────────────────────────────────────────────
-- 테이블
-- ─────────────────────────────────────────────

-- 교사가 바꾸는 운영 설정(한 줄만 존재)
create table public.app_settings (
  id smallint primary key default 1 check (id = 1),
  max_grade smallint not null default 3 check (max_grade between 1 and 6),
  max_class smallint not null default 10 check (max_class between 1 and 30),
  booking_window_days smallint not null default 21 check (booking_window_days between 1 and 90),
  retention_days smallint not null default 180 check (retention_days between 1 and 730),
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;

-- 요일별 상담 가능 시간. weekday는 ISO 기준(1=월 … 7=일)
create table public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null check (weekday between 1 and 7),
  slot_time time without time zone not null,
  capacity smallint not null default 1 check (capacity between 1 and 20),
  created_at timestamptz not null default now(),
  constraint availability_slots_weekday_time_key unique (weekday, slot_time)
);

-- 휴무일(시험, 행사, 방학 등)
create table public.closed_dates (
  closed_date date primary key,
  note text check (note is null or char_length(note) <= 100),
  created_at timestamptz not null default now()
);

-- 상담 신청
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  request_code text not null unique check (request_code ~ '^[A-Z2-9]{8}$'),
  student_name text not null check (char_length(student_name) between 1 and 20),
  grade smallint not null check (grade between 1 and 6),
  class_no smallint not null check (class_no between 1 and 30),
  slot_date date not null,
  slot_time time without time zone not null,
  topic text check (topic is null or topic in (
    'relationship', 'study_career', 'hard_feelings', 'just_talk', 'other', 'prefer_not'
  )),
  message text check (message is null or char_length(message) <= 1000),
  status text not null default 'new' check (status in ('new', 'checked', 'done')),
  teacher_memo text check (teacher_memo is null or char_length(teacher_memo) <= 2000),
  read_at timestamptz,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index requests_created_at_idx on public.requests (created_at desc);
create index requests_slot_idx on public.requests (slot_date, slot_time);
create index requests_status_idx on public.requests (status, done_at);

-- 관리자(교사) 계정 목록. SQL Editor에서만 관리한다.
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 상태가 '상담 완료'로 바뀐 시각을 기록해 보관 기간 계산에 쓴다.
create or replace function public.requests_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.status = 'done' and old.status is distinct from 'done' then
    new.done_at := now();
  elsif new.status <> 'done' then
    new.done_at := null;
  end if;
  return new;
end;
$$;

create trigger requests_touch
before update on public.requests
for each row execute function public.requests_touch();

-- ─────────────────────────────────────────────
-- 권한(RLS)
-- ─────────────────────────────────────────────

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
$$;

alter table public.app_settings enable row level security;
alter table public.availability_slots enable row level security;
alter table public.closed_dates enable row level security;
alter table public.requests enable row level security;
alter table public.admin_users enable row level security;

create policy "admin read settings" on public.app_settings
  for select to authenticated using (public.is_admin());
create policy "admin update settings" on public.app_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin manage slots" on public.availability_slots
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin manage closed dates" on public.closed_dates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin read requests" on public.requests
  for select to authenticated using (public.is_admin());
create policy "admin update requests" on public.requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete requests" on public.requests
  for delete to authenticated using (public.is_admin());

-- Supabase는 public 스키마에 기본 권한을 넓게 주므로 명시적으로 걷어낸다.
revoke all on table public.app_settings, public.availability_slots, public.closed_dates,
  public.requests, public.admin_users from public, anon, authenticated;

grant select, update on table public.app_settings to authenticated;
grant select, insert, update, delete on table public.availability_slots to authenticated;
grant select, insert, update, delete on table public.closed_dates to authenticated;
-- 신청 추가는 create_request 함수로만 한다. 교사는 조회·수정·삭제만 한다.
grant select, delete on table public.requests to authenticated;
grant update (status, teacher_memo, read_at) on table public.requests to authenticated;

-- ─────────────────────────────────────────────
-- 학생용 함수
-- ─────────────────────────────────────────────

create or replace function public.kst_now()
returns timestamp without time zone
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Seoul') $$;

create or replace function public.get_public_settings()
returns table (max_grade smallint, max_class smallint, booking_window_days smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select s.max_grade, s.max_class, s.booking_window_days
  from public.app_settings s
  where s.id = 1
$$;

-- 앞으로 booking_window_days일 동안 신청 가능한 칸과 남은 자리만 돌려준다.
-- 누가 신청했는지는 돌려주지 않는다.
create or replace function public.get_available_slots()
returns table (slot_date date, slot_time time without time zone, remaining integer)
language sql
stable
security definer
set search_path = ''
as $$
  with now_kst as (
    select public.kst_now() as ts
  ),
  days as (
    select generate_series(
      (select ts::date from now_kst),
      (select ts::date from now_kst) + (select s.booking_window_days from public.app_settings s where s.id = 1),
      interval '1 day'
    )::date as d
  ),
  candidates as (
    select days.d, a.slot_time, a.capacity
    from days
    join public.availability_slots a on a.weekday = extract(isodow from days.d)
    where not exists (select 1 from public.closed_dates c where c.closed_date = days.d)
      and (days.d + a.slot_time) > (select ts from now_kst)
  )
  select c.d, c.slot_time,
    (c.capacity - (
      select count(*) from public.requests r
      where r.slot_date = c.d and r.slot_time = c.slot_time
    ))::integer as remaining
  from candidates c
  where c.capacity > (
    select count(*) from public.requests r
    where r.slot_date = c.d and r.slot_time = c.slot_time
  )
  order by c.d, c.slot_time
$$;

create or replace function public.generate_request_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  -- 헷갈리는 글자(0, O, 1, I, L)를 뺀 31자
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(8);
  result text := '';
  i integer;
begin
  for i in 0..7 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % 31) + 1, 1);
  end loop;
  return result;
end;
$$;

create or replace function public.create_request(
  p_student_name text,
  p_grade smallint,
  p_class_no smallint,
  p_slot_date date,
  p_slot_time time without time zone,
  p_topic text default null,
  p_message text default null
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_settings public.app_settings;
  v_now timestamp := public.kst_now();
  v_capacity smallint;
  v_taken integer;
  v_code text;
  v_name text := btrim(coalesce(p_student_name, ''));
  v_message text := nullif(btrim(coalesce(p_message, '')), '');
begin
  select * into v_settings from public.app_settings where id = 1;

  if char_length(v_name) not between 1 and 20 then
    raise exception using errcode = '22023', message = 'invalid_name';
  end if;
  if p_grade is null or p_grade not between 1 and v_settings.max_grade
    or p_class_no is null or p_class_no not between 1 and v_settings.max_class then
    raise exception using errcode = '22023', message = 'invalid_grade_class';
  end if;
  if p_topic is not null and p_topic not in (
    'relationship', 'study_career', 'hard_feelings', 'just_talk', 'other', 'prefer_not'
  ) then
    raise exception using errcode = '22023', message = 'invalid_topic';
  end if;
  if v_message is not null and char_length(v_message) > 1000 then
    raise exception using errcode = '22023', message = 'message_too_long';
  end if;

  if p_slot_date is null or p_slot_time is null
    or (p_slot_date + p_slot_time) <= v_now
    or p_slot_date > v_now::date + v_settings.booking_window_days
    or exists (select 1 from public.closed_dates c where c.closed_date = p_slot_date) then
    raise exception using errcode = '22023', message = 'slot_not_available';
  end if;

  select a.capacity into v_capacity
  from public.availability_slots a
  where a.weekday = extract(isodow from p_slot_date) and a.slot_time = p_slot_time;
  if v_capacity is null then
    raise exception using errcode = '22023', message = 'slot_not_available';
  end if;

  -- 같은 칸에 동시에 들어온 신청을 한 줄로 세운다.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('slot:' || p_slot_date::text || ' ' || p_slot_time::text, 0)
  );

  select count(*) into v_taken
  from public.requests r
  where r.slot_date = p_slot_date and r.slot_time = p_slot_time;
  if v_taken >= v_capacity then
    raise exception using errcode = '23505', message = 'slot_full';
  end if;

  loop
    v_code := public.generate_request_code();
    begin
      insert into public.requests (
        request_code, student_name, grade, class_no, slot_date, slot_time, topic, message
      ) values (
        v_code, v_name, p_grade, p_class_no, p_slot_date, p_slot_time, p_topic, v_message
      );
      exit;
    exception when unique_violation then
      -- 신청번호가 우연히 겹치면 다시 뽑는다.
    end;
  end loop;

  return v_code;
end;
$$;

create or replace function public.get_request_status(p_code text)
returns table (status text, slot_date date, slot_time time without time zone)
language sql
stable
security definer
set search_path = ''
as $$
  select r.status, r.slot_date, r.slot_time
  from public.requests r
  where r.request_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

-- ─────────────────────────────────────────────
-- 교사용·정리용 함수
-- ─────────────────────────────────────────────

-- 상담 완료 후 p_older_than_days일이 지난 신청을 지운다. 0이면 완료 건 전부.
create or replace function public.admin_purge_done(p_older_than_days integer default 0)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_required';
  end if;
  delete from public.requests
  where status = 'done'
    and done_at <= now() - make_interval(days => greatest(coalesce(p_older_than_days, 0), 0));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 매일 자동 실행(pg_cron): 보관 기간이 지난 '상담 완료' 신청을 지운다.
create or replace function public.purge_expired_requests()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.requests r
  using public.app_settings s
  where s.id = 1
    and r.status = 'done'
    and r.done_at <= now() - make_interval(days => s.retention_days);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ─────────────────────────────────────────────
-- 함수 실행 권한
-- ─────────────────────────────────────────────

revoke all on function public.is_admin() from public, anon;
revoke all on function public.kst_now() from public, anon, authenticated;
revoke all on function public.requests_touch() from public, anon, authenticated;
revoke all on function public.generate_request_code() from public, anon, authenticated;
revoke all on function public.get_public_settings() from public;
revoke all on function public.get_available_slots() from public;
revoke all on function public.create_request(text, smallint, smallint, date, time without time zone, text, text) from public;
revoke all on function public.get_request_status(text) from public;
revoke all on function public.admin_purge_done(integer) from public, anon;
revoke all on function public.purge_expired_requests() from public, anon, authenticated;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.get_public_settings() to anon, authenticated;
grant execute on function public.get_available_slots() to anon, authenticated;
grant execute on function public.create_request(text, smallint, smallint, date, time without time zone, text, text) to anon, authenticated;
grant execute on function public.get_request_status(text) to anon, authenticated;
grant execute on function public.admin_purge_done(integer) to authenticated;
