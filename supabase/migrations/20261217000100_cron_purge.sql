-- 매일 03:00(KST) = 18:00(UTC)에 보관 기간이 지난 '상담 완료' 신청을 자동 삭제한다.
-- 보관 기간은 app_settings.retention_days(교사 화면 > 설정)에서 바꾼다.
create extension if not exists pg_cron;

select cron.schedule(
  'purge-expired-requests',
  '0 18 * * *',
  $$select public.purge_expired_requests()$$
);
