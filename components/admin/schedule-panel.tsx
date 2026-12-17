"use client";

import { useCallback, useEffect, useState } from "react";
import { WEEKDAYS } from "@/lib/constants";
import { formatDate, formatTime, todayKey } from "@/lib/date";
import { getBrowserClient } from "@/lib/supabase";
import type { AvailabilitySlot, ClosedDate } from "@/lib/types";

export function SchedulePanel() {
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [closed, setClosed] = useState<ClosedDate[]>([]);
  const [error, setError] = useState("");

  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [time, setTime] = useState("12:40");
  const [capacity, setCapacity] = useState(1);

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

  async function addSlots(event: React.FormEvent) {
    event.preventDefault();
    if (days.length === 0 || !time) return;
    const rows = days.map((weekday) => ({ weekday, slot_time: time, capacity }));
    const { error: insertError } = await getBrowserClient()
      .from("availability_slots").upsert(rows, { onConflict: "weekday,slot_time" });
    if (insertError) setError("시간을 추가하지 못했어요.");
    void load();
  }

  async function removeSlot(slot: AvailabilitySlot) {
    const { error: deleteError } = await getBrowserClient().from("availability_slots").delete().eq("id", slot.id);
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

      <section className="card">
        <h2 className="font-display text-lg font-bold">요일별 상담 가능 시간</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">학생은 여기 등록된 시간만 고를 수 있어요. 정원이 차면 그 시간은 학생 화면에서 사라져요.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-7">
          {WEEKDAYS.map((label, index) => {
            const weekday = index + 1;
            const daySlots = slots.filter((slot) => slot.weekday === weekday);
            return (
              <div key={label} className="rounded-xl bg-[var(--panel)] p-3">
                <p className="font-bold">{label}</p>
                {daySlots.length === 0 ? <p className="mt-1 text-xs text-[#8b9386]">없음</p> : (
                  <ul className="mt-2 space-y-1">
                    {daySlots.map((slot) => (
                      <li key={slot.id} className="flex items-center justify-between gap-1 rounded-lg bg-white px-2 py-1 text-sm">
                        <span>{formatTime(slot.slot_time)}{slot.capacity > 1 && <span className="text-xs text-[#8b9386]"> ·{slot.capacity}명</span>}</span>
                        <button type="button" aria-label={`${label} ${formatTime(slot.slot_time)} 삭제`} onClick={() => void removeSlot(slot)}
                          className="size-7 rounded-md text-[#8b9386] hover:bg-rose-50 hover:text-rose-600">✕</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={addSlots} className="mt-5 space-y-3 rounded-xl border border-[var(--line)] p-4">
          <p className="font-semibold">시간 추가</p>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((label, index) => {
              const weekday = index + 1;
              const on = days.includes(weekday);
              return (
                <button key={label} type="button" aria-pressed={on}
                  onClick={() => setDays(on ? days.filter((day) => day !== weekday) : [...days, weekday])}
                  className={`chip min-h-10 w-11 px-0 text-sm ${on ? "chip-on" : ""}`}>{label}</button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">시작 시각<input type="time" step={300} className="field mt-1 w-36" value={time} onChange={(event) => setTime(event.target.value)} required /></label>
            <label className="text-sm">정원<input type="number" min={1} max={20} className="field mt-1 w-24" value={capacity} onChange={(event) => setCapacity(Math.min(20, Math.max(1, Number(event.target.value) || 1)))} /></label>
            <button type="submit" className="min-h-12 rounded-xl bg-[var(--brand)] px-5 font-bold text-white">추가</button>
          </div>
          <p className="text-xs text-[var(--muted)]">같은 요일·시각이 이미 있으면 정원만 바뀌어요.</p>
        </form>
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
