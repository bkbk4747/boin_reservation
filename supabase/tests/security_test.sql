-- 보안·동작 테스트. scripts/test-db.sh가 로컬 Postgres에 마이그레이션을 적용한 뒤 실행한다.
\set ON_ERROR_STOP on

-- 준비(관리자 권한으로): 모든 요일 10:00(정원 1), 11:00(정원 2) 운영, 교사 계정 1명 + 일반 계정 1명
insert into public.availability_slots (weekday, slot_time, capacity)
select d, time '10:00', 1 from generate_series(1, 7) d
union all
select d, time '11:00', 2 from generate_series(1, 7) d;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'teacher@test'),
  ('00000000-0000-0000-0000-00000000000b', 'someone@test'),
  ('00000000-0000-0000-0000-00000000000c', 'manager@test');
insert into public.admin_users (user_id) values ('00000000-0000-0000-0000-00000000000a');
insert into public.admin_users (user_id, role, password_changed_at)
values ('00000000-0000-0000-0000-00000000000c', 'manager', now());
insert into public.closed_dates (closed_date) values ((now() at time zone 'Asia/Seoul')::date + 3);

create temp table t_ctx (k text primary key, v text);
grant all on t_ctx to anon, authenticated;

-- ── 학생(anon) ─────────────────────────────
set role anon;

do $$
begin
  perform 1 from public.requests;
  raise exception 'FAIL: anon이 requests를 직접 읽음';
exception when insufficient_privilege then
  raise notice 'PASS: anon은 requests 직접 조회 불가';
end $$;

do $$
begin
  insert into public.requests (request_code, student_name, grade, class_no, slot_date, slot_time)
  values ('ABCDEFGH', 'x', 1, 1, current_date + 1, '10:00');
  raise exception 'FAIL: anon이 requests에 직접 insert';
exception when insufficient_privilege then
  raise notice 'PASS: anon은 requests 직접 insert 불가';
end $$;

do $$
begin
  perform 1 from public.app_settings;
  raise exception 'FAIL: anon이 app_settings를 직접 읽음';
exception when insufficient_privilege then
  raise notice 'PASS: anon은 설정 테이블 직접 조회 불가';
end $$;

do $$
declare n integer;
begin
  select count(*) into n from public.get_available_slots();
  assert n > 0, 'FAIL: 신청 가능 칸이 비어 있음';
  assert not exists (
    select 1 from public.get_available_slots() where slot_date = (now() at time zone 'Asia/Seoul')::date + 3
  ), 'FAIL: 휴무일이 신청 가능으로 나옴';
  raise notice 'PASS: 신청 가능 칸 % 개, 휴무일 제외', n;
end $$;

do $$
declare v_code text;
begin
  v_code := public.create_request('홍길동', 2::smallint, 3::smallint,
    (now() at time zone 'Asia/Seoul')::date + 1, time '10:00', 'hard_feelings', '  들어주세요  ');
  assert v_code ~ '^[A-Z2-9]{8}$', 'FAIL: 신청번호 형식 ' || v_code;
  insert into t_ctx values ('code', v_code);
  raise notice 'PASS: 신청 성공, 신청번호 %', v_code;
end $$;

do $$
begin
  perform public.create_request('김철수', 1::smallint, 1::smallint,
    (now() at time zone 'Asia/Seoul')::date + 1, time '10:00');
  raise exception 'FAIL: 정원 1칸에 두 번째 신청이 들어감';
exception when unique_violation then
  raise notice 'PASS: 정원 찬 칸은 거절(slot_full)';
end $$;

do $$
begin
  perform public.create_request('가', 1::smallint, 1::smallint, (now() at time zone 'Asia/Seoul')::date + 1, time '11:00');
  perform public.create_request('나', 1::smallint, 2::smallint, (now() at time zone 'Asia/Seoul')::date + 1, time '11:00');
  assert not exists (
    select 1 from public.get_available_slots()
    where slot_date = (now() at time zone 'Asia/Seoul')::date + 1 and slot_time = time '11:00'
  ), 'FAIL: 다 찬 칸이 목록에 남아 있음';
  raise notice 'PASS: 정원 2칸은 2명까지 받고 목록에서 사라짐';
end $$;

do $$
declare
  bad record;
  ok integer := 0;
begin
  for bad in
    select * from (values
      ('', 1, 1, 1, '10:00', null, 'invalid_name'),
      ('이름', 4, 1, 1, '10:00', null, 'invalid_grade_class'),
      ('이름', 1, 11, 1, '10:00', null, 'invalid_grade_class'),
      ('이름', 1, 1, 1, '10:00', 'hack', 'invalid_topic'),
      ('이름', 1, 1, -1, '10:00', null, 'slot_not_available'),
      ('이름', 1, 1, 2, '10:30', null, 'slot_not_available'),
      ('이름', 1, 1, 3, '10:00', null, 'slot_not_available'),
      ('이름', 1, 1, 60, '10:00', null, 'slot_not_available')
    ) as v(name, grade, class_no, day_offset, t, topic, expected)
  loop
    begin
      perform public.create_request(bad.name, bad.grade::smallint, bad.class_no::smallint,
        (now() at time zone 'Asia/Seoul')::date + bad.day_offset, bad.t::time, bad.topic);
      raise exception 'FAIL: 잘못된 입력 통과 (기대 %)', bad.expected;
    exception when sqlstate '22023' then
      assert sqlerrm = bad.expected, 'FAIL: 기대 ' || bad.expected || ', 실제 ' || sqlerrm;
      ok := ok + 1;
    end;
  end loop;
  raise notice 'PASS: 잘못된 입력 % 건 모두 거절', ok;
end $$;

do $$
declare
  v_code text := (select v from t_ctx where k = 'code');
  r record;
begin
  select * into r from public.get_request_status(lower(substr(v_code, 1, 4)) || '-' || substr(v_code, 5));
  assert r.status = 'new', 'FAIL: 신청번호 조회 실패';
  assert not exists (select 1 from public.get_request_status('ZZZZZZZZ')), 'FAIL: 없는 번호가 조회됨';
  raise notice 'PASS: 신청번호 조회(소문자·하이픈 허용), 없는 번호는 빈 결과';
end $$;

do $$
begin
  perform public.purge_expired_requests();
  raise exception 'FAIL: anon이 자동 삭제 함수를 실행함';
exception when insufficient_privilege then
  raise notice 'PASS: anon은 자동 삭제 함수 실행 불가';
end $$;

-- ── 로그인했지만 관리자가 아닌 계정 ──────────
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';

do $$
declare n integer;
begin
  select count(*) into n from public.requests;
  assert n = 0, 'FAIL: 일반 계정이 신청 ' || n || '건을 봄';
  update public.requests set status = 'done';
  get diagnostics n = row_count;
  assert n = 0, 'FAIL: 일반 계정이 신청을 수정함';
  delete from public.requests;
  get diagnostics n = row_count;
  assert n = 0, 'FAIL: 일반 계정이 신청을 삭제함';
  assert not public.is_admin(), 'FAIL: 일반 계정이 관리자로 판정';
  raise notice 'PASS: 일반 로그인 계정은 신청 조회·수정·삭제 불가';
end $$;

do $$
begin
  perform public.admin_purge_done(0);
  raise exception 'FAIL: 일반 계정이 일괄 삭제 실행';
exception when insufficient_privilege then
  raise notice 'PASS: 일반 계정은 일괄 삭제 불가';
end $$;

do $$
begin
  assert public.get_admin_status() = 'none', 'FAIL: 일반 계정 상태가 none이 아님';
  perform public.mark_password_changed();
  raise exception 'FAIL: 일반 계정이 비밀번호 변경 표시를 함';
exception when insufficient_privilege then
  raise notice 'PASS: 일반 계정은 선생님 상태 none, 변경 표시 불가';
end $$;

-- ── 교사(관리자) ───────────────────────────
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';

-- 첫 로그인: 비밀번호를 바꾸기 전에는 DB에서도 신청이 보이지 않는다.
do $$
declare n integer;
begin
  assert public.get_admin_status() = 'needs_password_change', 'FAIL: 변경 전 상태가 needs_password_change가 아님';
  assert not public.is_admin(), 'FAIL: 변경 전인데 관리자로 판정';
  select count(*) into n from public.requests;
  assert n = 0, 'FAIL: 비밀번호 변경 전 선생님이 신청 ' || n || '건을 봄';
  perform 1 from public.app_settings;
  get diagnostics n = row_count;
  assert n = 0, 'FAIL: 비밀번호 변경 전 설정이 보임';
  raise notice 'PASS: 비밀번호 변경 전에는 선생님도 신청·설정 조회 불가';
end $$;

do $$
begin
  perform public.mark_password_changed();
  assert public.get_admin_status() = 'teacher', 'FAIL: 변경 후 상태가 teacher가 아님';
  raise notice 'PASS: 비밀번호 변경 후 선생님 권한 활성화';
end $$;

do $$
declare
  n integer;
  r record;
  v_code text := (select v from t_ctx where k = 'code');
begin
  assert public.is_admin(), 'FAIL: 교사가 관리자로 판정되지 않음';
  select count(*) into n from public.requests;
  assert n = 3, 'FAIL: 교사가 본 신청 수 ' || n;

  select * into r from public.requests where request_code = v_code;
  assert r.message = '들어주세요', 'FAIL: 하고 싶은 말 앞뒤 공백 정리 안 됨';

  update public.requests set status = 'checked', read_at = now(), teacher_memo = '메모'
  where request_code = v_code;
  update public.requests set status = 'done' where request_code = v_code;
  select * into r from public.requests where request_code = v_code;
  assert r.status = 'done' and r.done_at is not null, 'FAIL: 완료 시각 기록 안 됨';
  raise notice 'PASS: 교사는 상태·메모 변경 가능, 완료 시각 자동 기록';
end $$;

do $$
begin
  update public.requests set student_name = '변조';
  raise exception 'FAIL: 교사가 학생 이름을 바꿈';
exception when insufficient_privilege then
  raise notice 'PASS: 학생이 쓴 내용(이름 등)은 교사도 수정 불가';
end $$;

do $$
declare n integer;
begin
  n := public.admin_purge_done(0);
  assert n = 1, 'FAIL: 완료 건 일괄 삭제 수 ' || n;
  select count(*) into n from public.requests;
  assert n = 2, 'FAIL: 남은 신청 수 ' || n;
  raise notice 'PASS: 상담 완료 건 일괄 삭제';
end $$;

-- ── 관리 담당자: 계정만 관리, 상담 데이터는 못 봄 ──
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';

do $$
declare n integer;
begin
  assert public.get_admin_status() = 'manager', 'FAIL: 관리 담당자 상태가 manager가 아님';
  assert not public.is_admin(), 'FAIL: 관리 담당자가 상담 데이터 권한을 가짐';
  select count(*) into n from public.requests;
  assert n = 0, 'FAIL: 관리 담당자가 신청 ' || n || '건을 봄';
  update public.requests set teacher_memo = 'x';
  get diagnostics n = row_count;
  assert n = 0, 'FAIL: 관리 담당자가 신청을 수정함';
  select count(*) into n from public.availability_slots;
  assert n = 0, 'FAIL: 관리 담당자가 상담 시간을 봄';
  raise notice 'PASS: 관리 담당자는 상담 신청·시간을 보거나 바꿀 수 없음';
end $$;

do $$
begin
  perform public.admin_purge_done(0);
  raise exception 'FAIL: 관리 담당자가 일괄 삭제 실행';
exception when insufficient_privilege then
  raise notice 'PASS: 관리 담당자는 신청 일괄 삭제 불가';
end $$;

do $$
begin
  insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-00000000000b', 'teacher');
  raise exception 'FAIL: 브라우저 권한으로 계정 등록이 됨';
exception when insufficient_privilege then
  raise notice 'PASS: 계정 등록은 브라우저 권한으로 불가(서버 전용)';
end $$;

reset request.jwt.claim.sub;

-- ── 자동 삭제(cron이 부르는 함수) ─────────────
reset role;

do $$
declare n integer;
begin
  update public.requests set status = 'done';
  update public.requests set done_at = now() - interval '200 days'
  where id = (select id from public.requests order by created_at limit 1);
  n := public.purge_expired_requests();
  assert n = 1, 'FAIL: 보관 기간 지난 건 삭제 수 ' || n;
  select count(*) into n from public.requests;
  assert n = 1, 'FAIL: 보관 기간 안 지난 건까지 삭제됨';
  raise notice 'PASS: 보관 기간(180일) 지난 완료 건만 자동 삭제';
end $$;

\echo '=== 모든 테스트 통과 ==='
