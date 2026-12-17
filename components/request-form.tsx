"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EmergencyNotice } from "@/components/emergency-notice";
import { MESSAGE_MAX, NAME_MAX, PLACE, TOPICS, type TopicValue } from "@/lib/constants";
import { formatCode, formatDate, formatTime } from "@/lib/date";
import { rememberCode } from "@/lib/recent-codes";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import type { PublicSettings, Slot } from "@/lib/types";

type Completed = { code: string; slotDate: string; slotTime: string };

const DEFAULT_SETTINGS: PublicSettings = { max_grade: 3, max_class: 10, booking_window_days: 21 };

export function RequestForm() {
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_SETTINGS);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [slotDate, setSlotDate] = useState("");
  const [slotTime, setSlotTime] = useState("");
  const [studentName, setStudentName] = useState("");
  const [grade, setGrade] = useState<number | null>(null);
  const [classNo, setClassNo] = useState<number | null>(null);
  const [topic, setTopic] = useState<TopicValue | null>(null);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [completed, setCompleted] = useState<Completed | null>(null);

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      if (!isSupabaseConfigured) {
        setSlots(demoSlots());
        return;
      }
      const client = getBrowserClient();
      const [settingsResult, slotsResult] = await Promise.all([
        client.rpc("get_public_settings"),
        client.rpc("get_available_slots"),
      ]);
      if (settingsResult.error || slotsResult.error) throw new Error("load failed");
      const row = (settingsResult.data as PublicSettings[] | null)?.[0];
      if (row) setSettings(row);
      setSlots((slotsResult.data as Slot[]) ?? []);
    } catch {
      setLoadError("상담 가능한 시간을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const task = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(task);
  }, []);

  const dates = useMemo(() => [...new Set(slots.map((slot) => slot.slot_date))], [slots]);
  const timesForDate = useMemo(() => slots.filter((slot) => slot.slot_date === slotDate), [slots, slotDate]);

  const ready = Boolean(slotDate && slotTime && studentName.trim() && grade && classNo && consent);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || submitting) return;
    if (!isSupabaseConfigured) {
      setSubmitError("미리보기 모드라서 실제로 저장되지 않아요.");
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: studentName.trim(), grade, classNo, slotDate, slotTime,
          topic, message: message.trim() || null, consent,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setSubmitError(result.error ?? "신청을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
        if (response.status === 409) {
          setSlotTime("");
          void load();
        }
        return;
      }
      rememberCode(result.code);
      setCompleted({ code: result.code, slotDate, slotTime });
      window.scrollTo({ top: 0 });
    } catch {
      setSubmitError("인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  if (completed) return <Done completed={completed} />;

  return (
    <main className="mx-auto max-w-lg px-4 safe-top safe-bottom">
      <header className="px-1 pb-5">
        <p className="text-sm font-bold text-[var(--brand)]">보인고 상담실 · Wee Class</p>
        <h1 className="mt-1 text-[28px] font-extrabold tracking-tight">상담 신청</h1>
        <p className="mt-2 text-[15px] leading-6 text-slate-600">
          1~2분이면 끝나요. 신청 내용은 <strong>상담 선생님만</strong> 볼 수 있어요.
        </p>
        <Link href="/status" className="mt-3 inline-block text-sm font-semibold text-[var(--brand)] underline underline-offset-4">
          이미 신청했나요? 신청번호로 확인하기 →
        </Link>
      </header>

      {!isSupabaseConfigured && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          미리보기 모드입니다. Supabase를 연결하면 실제 신청이 저장돼요.
        </p>
      )}

      <form onSubmit={submit} className="space-y-4">
        <section className="card" aria-labelledby="when">
          <h2 id="when" className="text-lg font-bold">1. 언제 상담받고 싶나요?</h2>
          {loading ? (
            <p className="mt-4 text-slate-500">불러오는 중…</p>
          ) : loadError ? (
            <p role="alert" className="mt-4 text-rose-600">{loadError}</p>
          ) : dates.length === 0 ? (
            <p className="mt-4 leading-6 text-slate-600">
              지금은 신청할 수 있는 시간이 없어요.<br />직접 <strong>{PLACE}</strong>로 찾아와도 괜찮아요.
            </p>
          ) : (
            <>
              <p className="mt-1 text-sm text-slate-500">날짜를 고르면 시간이 나와요.</p>
              <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
                {dates.map((date) => (
                  <button key={date} type="button" aria-pressed={slotDate === date}
                    onClick={() => { setSlotDate(date); setSlotTime(""); }}
                    className={`chip shrink-0 px-4 ${slotDate === date ? "chip-on" : ""}`}>
                    {formatDate(date)}
                  </button>
                ))}
              </div>
              {slotDate && (
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {timesForDate.map((slot) => (
                    <button key={slot.slot_time} type="button" aria-pressed={slotTime === slot.slot_time}
                      onClick={() => setSlotTime(slot.slot_time)}
                      className={`chip ${slotTime === slot.slot_time ? "chip-on" : ""}`}>
                      {formatTime(slot.slot_time)}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        <section className="card" aria-labelledby="who">
          <h2 id="who" className="text-lg font-bold">2. 누구인가요?</h2>
          <label className="mt-4 block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">이름</span>
            <input className="field" value={studentName} maxLength={NAME_MAX} autoComplete="name"
              onChange={(event) => setStudentName(event.target.value)} placeholder="이름" />
          </label>
          <p className="mb-2 mt-4 text-sm font-semibold text-slate-700">학년</p>
          <div className="grid grid-cols-3 gap-2">
            {range(settings.max_grade).map((value) => (
              <button key={value} type="button" aria-pressed={grade === value} onClick={() => setGrade(value)}
                className={`chip ${grade === value ? "chip-on" : ""}`}>{value}학년</button>
            ))}
          </div>
          <p className="mb-2 mt-4 text-sm font-semibold text-slate-700">반</p>
          <div className="grid grid-cols-5 gap-2">
            {range(settings.max_class).map((value) => (
              <button key={value} type="button" aria-pressed={classNo === value} onClick={() => setClassNo(value)}
                className={`chip whitespace-nowrap px-0 text-sm ${classNo === value ? "chip-on" : ""}`}>{value}반</button>
            ))}
          </div>
        </section>

        <section className="card" aria-labelledby="topic">
          <h2 id="topic" className="text-lg font-bold">3. 어떤 이야기인가요? <span className="text-sm font-medium text-slate-400">(선택)</span></h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {TOPICS.map((item) => (
              <button key={item.value} type="button" aria-pressed={topic === item.value}
                onClick={() => setTopic(topic === item.value ? null : item.value)}
                className={`chip px-2 text-sm leading-5 ${topic === item.value ? "chip-on" : ""}`}>{item.label}</button>
            ))}
          </div>
          <label className="mt-5 block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">하고 싶은 말 <span className="font-medium text-slate-400">(선택)</span></span>
            <textarea className="field min-h-28 py-3 leading-6" value={message} maxLength={MESSAGE_MAX}
              onChange={(event) => setMessage(event.target.value)} placeholder="편하게 적어도 되고, 비워 둬도 괜찮아요." />
            <span className="mt-1 block text-right text-xs text-slate-400">{message.length}/{MESSAGE_MAX}</span>
          </label>
        </section>

        <section className="card text-sm leading-6 text-slate-600" aria-labelledby="privacy">
          <h2 id="privacy" className="text-base font-bold text-slate-800">개인정보 수집·이용 안내</h2>
          <ul className="mt-2 list-disc space-y-0.5 pl-5">
            <li>수집 항목: 이름, 학년·반, 희망 일시, 상담 주제·하고 싶은 말(쓴 경우)</li>
            <li>목적: 상담 일정 확인과 상담 진행</li>
            <li>보관: 상담 완료 후 일정 기간이 지나면 삭제</li>
            <li>열람: 상담 선생님만 볼 수 있어요</li>
          </ul>
          <label className="mt-3 flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-4 font-semibold text-slate-800">
            <input type="checkbox" className="size-5 accent-[var(--brand)]" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            위 내용에 동의해요
          </label>
        </section>

        {submitError && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-[15px] text-rose-700">{submitError}</p>}

        <button type="submit" className="btn-primary" disabled={!ready || submitting}>
          {submitting ? "보내는 중…" : "상담 신청하기"}
        </button>
        {!ready && <p className="text-center text-sm text-slate-500">{missingHint({ slotDate, slotTime, studentName, grade, classNo, consent })}</p>}

        <EmergencyNotice compact />
      </form>
    </main>
  );
}

function Done({ completed }: { completed: Completed }) {
  const [copied, setCopied] = useState(false);
  const code = formatCode(completed.code);
  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 safe-top safe-bottom">
      <section className="card text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-[var(--brand)] text-3xl text-white">✓</div>
        <h1 className="mt-4 text-2xl font-extrabold">신청이 완료됐어요</h1>
        <p className="mt-2 text-[15px] leading-6 text-slate-600">
          {formatDate(completed.slotDate)} {formatTime(completed.slotTime)}<br />{PLACE}
        </p>
        <div className="mt-5 rounded-2xl bg-slate-50 p-4">
          <p className="text-sm text-slate-500">신청번호</p>
          <p className="mt-1 font-mono text-3xl font-extrabold tracking-widest text-[var(--brand)]">{code}</p>
          <button type="button" className="mt-3 min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold"
            onClick={async () => {
              try { await navigator.clipboard.writeText(code); setCopied(true); } catch { setCopied(false); }
            }}>
            {copied ? "복사했어요" : "번호 복사"}
          </button>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            번호를 캡처하거나 적어 두세요.<br />이 번호로 선생님이 확인했는지 볼 수 있어요.
          </p>
        </div>
        <Link href={`/status?code=${completed.code}`} className="mt-4 inline-block text-sm font-semibold text-[var(--brand)] underline underline-offset-4">
          신청 상태 보러 가기 →
        </Link>
      </section>
      <EmergencyNotice />
    </main>
  );
}

function missingHint(state: { slotDate: string; slotTime: string; studentName: string; grade: number | null; classNo: number | null; consent: boolean }) {
  if (!state.slotDate || !state.slotTime) return "날짜와 시간을 골라 주세요.";
  if (!state.studentName.trim()) return "이름을 적어 주세요.";
  if (!state.grade || !state.classNo) return "학년과 반을 골라 주세요.";
  if (!state.consent) return "개인정보 안내에 동의해 주세요.";
  return "";
}

function range(count: number) {
  return Array.from({ length: count }, (_, index) => index + 1);
}

/** Supabase 연결 전 화면 확인용 가짜 시간표 */
function demoSlots(): Slot[] {
  const result: Slot[] = [];
  const base = new Date();
  for (let offset = 1; result.length < 18; offset += 1) {
    const day = new Date(base.getTime() + offset * 86_400_000);
    if (day.getDay() === 0 || day.getDay() === 6) continue;
    const key = day.toISOString().slice(0, 10);
    for (const time of ["12:40:00", "15:30:00", "16:30:00"]) result.push({ slot_date: key, slot_time: time, remaining: 1 });
  }
  return result;
}
