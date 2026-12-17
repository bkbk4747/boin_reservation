"use client";

import { useCallback, useEffect, useState } from "react";
import { SCHEDULE_HOURS, SCHEDULE_WEEKDAYS, WEEKDAYS, hourToSlotTime } from "@/lib/constants";
import { formatDate, formatTime, todayKey } from "@/lib/date";
import { getBrowserClient } from "@/lib/supabase";
import type { AvailabilitySlot, ClosedDate } from "@/lib/types";

export function SchedulePanel() {
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [closed, setClosed] = useState<ClosedDate[]>([]);
  const [error, setError] = useState("");

  const [saving, setSaving] = useState(false);

  const [closedDate, setClosedDate] = useState("");
  const [closedNote, setClosedNote] = useState("");

  const load = useCallback(async () => {
    const client = getBrowserClient();
    const [slotResult, closedResult] = await Promise.all([
      client.from("availability_slots").select("id,weekday,slot_time,capacity").order("weekday").order("slot_time"),
      client.from("closed_dates").select("closed_date,note").gte("closed_date", todayKey()).order("closed_date"),
    ]);
    if (slotResult.error || closedResult.error) setError("불러오지 못했어요.");
    else {
      setError("");
      setSlots(slotResult.data as AvailabilitySlot[]);
      setClosed(closedResult.data as ClosedDate[]);
    }
  }, []);

  useEffect(() => {
    const task = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(task);
  }, [load]);

  const slotKey = (weekday: number, slotTime: string) => `${weekday}-${slotTime.slice(0, 5)}`;
  const slotMap = new Map(slots.map((slot) => [slotKey(slot.weekday, slot.slot_time), slot]));
  const inGrid = (slot: AvailabilitySlot) =>
    (SCHEDULE_WEEKDAYS as readonly number[]).includes(slot.weekday) &&
    (SCHEDULE_HOURS as readonly number[]).some((hour) => slotKey(slot.weekday, slot.slot_time) === slotKey(slot.weekday, hourToSlotTime(hour)));
  const extraSlots = slots.filter((slot) => !inGrid(slot));

  /** 여러 칸을 한 번에 켜거나 끈다. 칸 하나도 같은 함수로 처리한다. */
  async function setCells(cells: { weekday: number; hour: number }[], on: boolean) {
    if (saving || cells.length === 0) return;
    setSaving(true);
    setError("");
    const client = getBrowserClient();
    if (on) {
      const rows = cells
        .filter(({ weekday, hour }) => !slotMap.has(slotKey(weekday, hourToSlotTime(hour))))
        .map(({ weekday, hour }) => ({ weekday, slot_time: hourToSlotTime(hour), capacity: 1 }));
      if (rows.length) {
        const { error: insertError } = await client.from("availability_slots").upsert(rows, { onConflict: "weekday,slot_time", ignoreDuplicates: true });
        if (insertError) setError("저장하지 못했어요. 다시 시도해 주세요.");
      }
    } else {
      const ids = cells
        .map(({ weekday, hour }) => slotMap.get(slotKey(weekday, hourToSlotTime(hour)))?.id)
        .filter((id): id is AvailabilitySlot["id"] => id !== undefined);
      if (ids.length) {
        const { error: deleteError } = await client.from("availability_slots").delete().in("id", ids);
        if (deleteError) setError("저장하지 못했어요. 다시 시도해 주세요.");
      }
    }
    await load();
    setSaving(false);
  }

  const isOn = (weekday: number, hour: number) => slotMap.has(slotKey(weekday, hourToSlotTime(hour)));
  const allCells = SCHEDULE_WEEKDAYS.flatMap((weekday) => SCHEDULE_HOURS.map((hour) => ({ weekday, hour })));
  const dayCells = (weekday: number) => SCHEDULE_HOURS.map((hour) => ({ weekday, hour }));
  const hourCells = (hour: number) => SCHEDULE_WEEKDAYS.map((weekday) => ({ weekday, hour }));
  const toggleGroup = (cells: { weekday: number; hour: number }[]) =>
    void setCells(cells, !cells.every(({ weekday, hour }) => isOn(weekday, hour)));
  const onCount = allCells.filter(({ weekday, hour }) => isOn(weekday, hour)).length;

  async function removeExtra() {
    if (!window.confirm(`시간표 밖의 시간 ${extraSlots.length}개를 지울까요?`)) return;
    const { error: deleteError } = await getBrowserClient().from("availability_slots").delete().in("id", extraSlots.map((slot) => slot.id));
    if (deleteError) setError("삭제하지 못했어요.");
    void load();
  }

  async function addClosed(event: React.FormEvent) {
    event.preventDefault();
    if (!closedDate) return;
    const { error: insertError } = await getBrowserClient()
      .from("closed_dates").upsert({ closed_date: closedDate, note: closedNote.trim() || null });
    if (insertError) setError("휴무일을 추가하지 못했어요.");
    setClosedDate("");
    setClosedNote("");
    void load();
  }

  async function removeClosed(date: string) {
    const { error: deleteError } = await getBrowserClient().from("closed_dates").delete().eq("closed_date", date);
    if (deleteError) setError("삭제하지 못했어요.");
    void load();
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-700">{error}</p>}

      <section className="card p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">상담 가능 시간</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
              칸을 누르면 바로 저장돼요. <strong className="text-[var(--brand-deep)]">초록 칸</strong>만 학생이 고를 수 있어요. <br className="hidden sm:inline" />
              요일이나 시간을 누르면 그 줄 전체를 켜고 꺼요. 한 칸에 학생 1명(1교시)이에요.
            </p>
          </div>
          <div className="flex gap-2 text-sm">
            <button type="button" disabled={saving} onClick={() => void setCells(allCells, true)} className="btn-ghost min-h-10 px-3">전체 켜기</button>
            <button type="button" disabled={saving} onClick={() => { if (window.confirm("모든 시간을 끌까요? 학생이 신청할 수 없게 돼요.")) void setCells(allCells, false); }} className="btn-ghost min-h-10 px-3">전체 끄기</button>
          </div>
        </div>

        <div className={`mt-4 grid grid-cols-[3.9rem_repeat(5,minmax(0,1fr))] gap-1.5 sm:grid-cols-[6rem_repeat(5,minmax(0,1fr))] sm:gap-2 ${saving ? "opacity-70" : ""}`}
          role="grid" aria-label="상담 가능 시간표" aria-busy={saving}>
          <span aria-hidden />
          {SCHEDULE_WEEKDAYS.map((weekday) => (
            <button key={weekday} type="button" disabled={saving} onClick={() => toggleGroup(dayCells(weekday))}
              aria-label={`${WEEKDAYS[weekday - 1]}요일 전체 켜기/끄기`}
              className="font-display min-h-10 rounded-lg text-[15px] font-bold hover:bg-[var(--panel)]">{WEEKDAYS[weekday - 1]}</button>
          ))}
          {SCHEDULE_HOURS.map((hour) => (
            <div key={hour} role="row" className="contents">
              <button type="button" disabled={saving} onClick={() => toggleGroup(hourCells(hour))}
                aria-label={`${formatTime(hourToSlotTime(hour))} 전체 켜기/끄기`}
                className="min-h-11 rounded-lg pr-1 text-right text-[13px] leading-tight whitespace-nowrap text-[var(--muted)] hover:bg-[var(--panel)] sm:text-sm">
                {formatTime(hourToSlotTime(hour)).replace(":00", "시")}
              </button>
              {SCHEDULE_WEEKDAYS.map((weekday) => {
                const on = isOn(weekday, hour);
                return (
                  <button key={weekday} type="button" role="gridcell" aria-pressed={on} disabled={saving}
                    aria-label={`${WEEKDAYS[weekday - 1]} ${formatTime(hourToSlotTime(hour))} ${on ? "가능" : "닫힘"}`}
                    onClick={() => void setCells([{ weekday, hour }], !on)}
                    className={`min-h-11 rounded-lg border text-[13px] transition active:scale-[0.97] sm:text-sm ${on ? "border-[var(--brand)] bg-[var(--brand)] font-bold text-white" : "border-[var(--line)] bg-white text-[#a3aa9f] hover:border-[var(--sage)]"}`}>
                    {on ? "가능" : "닫힘"}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="mt-3 text-right text-sm text-[var(--muted)]" aria-live="polite">{saving ? "저장 중…" : `열린 칸 ${onCount}개 / ${allCells.length}개`}</p>

        {extraSlots.length > 0 && (
          <div className="panel mt-4 flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span>시간표 밖에 예전에 등록한 시간 {extraSlots.length}개가 있어요(학생에게 보임).</span>
            <button type="button" onClick={() => void removeExtra()} className="min-h-9 rounded-lg px-2 font-semibold text-rose-600 hover:bg-rose-50">모두 지우기</button>
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="font-display text-lg font-bold">휴무일</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">시험, 행사, 출장, 방학처럼 상담이 없는 날을 등록하면 그날은 신청을 받지 않아요.</p>
        <form onSubmit={addClosed} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm">날짜<input type="date" className="field mt-1 w-44" min={todayKey()} value={closedDate} onChange={(event) => setClosedDate(event.target.value)} required /></label>
          <label className="min-w-40 flex-1 text-sm">메모(선택)<input className="field mt-1" maxLength={100} placeholder="예: 중간고사" value={closedNote} onChange={(event) => setClosedNote(event.target.value)} /></label>
          <button type="submit" className="min-h-12 rounded-xl bg-[var(--brand)] px-5 font-bold text-white">추가</button>
        </form>
        {closed.length > 0 && (
          <ul className="mt-4 divide-y divide-[#ecefe7] rounded-xl bg-[var(--panel)]">
            {closed.map((item) => (
              <li key={item.closed_date} className="flex items-center justify-between px-4 py-2 text-sm">
                <span><strong>{formatDate(item.closed_date)}</strong> {item.note && <span className="text-[var(--muted)]">· {item.note}</span>}</span>
                <button type="button" onClick={() => void removeClosed(item.closed_date)} className="min-h-9 rounded-lg px-2 text-rose-600 hover:bg-rose-50">삭제</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
