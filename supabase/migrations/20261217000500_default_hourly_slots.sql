-- 기본 상담 시간표: 월~금, 9시~16시 시작(1교시 = 1시간), 정원 1명.
-- 선생님은 '상담 시간' 탭에서 칸을 눌러 켜고 끈다. 이미 있는 칸은 건드리지 않는다.
insert into public.availability_slots (weekday, slot_time, capacity)
select d, make_time(h, 0, 0), 1
from generate_series(1, 5) as d, generate_series(9, 16) as h
on conflict (weekday, slot_time) do nothing;
