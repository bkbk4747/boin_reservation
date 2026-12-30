-- 상담 시간표 변경: 9~10시 칸을 없애고 17~18시 칸을 추가한다(월~금 10시~17시 시작, 마지막 상담 18시 종료).
-- 이미 접수된 신청(requests)은 건드리지 않는다.
delete from public.availability_slots
where weekday between 1 and 5 and slot_time = time '09:00';

insert into public.availability_slots (weekday, slot_time, capacity)
select d, time '17:00', 1
from generate_series(1, 5) as d
on conflict (weekday, slot_time) do nothing;
