"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EmergencyNotice } from "@/components/emergency-notice";
import { CalendarOffIcon, Hero, SectionTitle, SiteHeader } from "@/components/ui";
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
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 safe-bottom">
        <Hero title="편하게 이야기해요." subtitle="상담 신청은 1~2분이면 끝나요."
          action={<Link href="/status" className="link text-[16px]">신청 내역 확인 →</Link>} />

        {!isSupabaseConfigured && (
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            미리보기 모드입니다. Supabase를 연결하면 실제 신청이 저장돼요.
          </p>
        )}

        <form onSubmit={submit} className="mt-8 space-y-10">
          <section aria-labelledby="when">
            <SectionTitle id="when">상담 시간</SectionTitle>
            {loading ? (
              <div className="panel px-6 py-6 text-[var(--muted)]" role="status">상담 가능한 시간을 불러오는 중…</div>
            ) : loadError ? (
              <div className="panel px-6 py-5" role="alert">
                <p className="text-[#a3242a]">{loadError}</p>
                <button type="button" onClick={() => void load()} className="btn-ghost mt-3 text-sm">다시 불러오기</button>
              </div>
            ) : dates.length === 0 ? (
              <div className="panel flex items-center gap-5 px-6 py-6 sm:px-8">
                <CalendarOffIcon />
                <span aria-hidden className="h-12 w-px bg-[#c9d0c2]" />
                <div>
                  <p className="font-display text-[17px] font-bold">지금은 신청할 수 있는 시간이 없어요.</p>
                  <p className="mt-1 text-[15px] leading-6 text-[var(--ink)]">{PLACE}로 직접 찾아와도 괜찮아요.</p>
                </div>
              </div>
            ) : (
              <>
                <p className="mb-3 text-[15px] text-[var(--muted)]">날짜를 고르면 시간이 나와요.</p>
                <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                  {dates.map((date) => (
                    <button key={date} type="button" aria-pressed={slotDate === date}
                      onClick={() => { setSlotDate(date); setSlotTime(""); }}
                      className={`chip shrink-0 px-4 ${slotDate === date ? "chip-on" : ""}`}>
                      {formatDate(date)}
                    </button>
                  ))}
                </div>
                {slotDate && (
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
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

          <section aria-labelledby="who">
            <SectionTitle id="who">학생 정보</SectionTitle>
            <div className="grid grid-cols-[3.25rem_1fr] items-start gap-x-3 gap-y-4 sm:grid-cols-[5.5rem_1fr]">
              <label htmlFor="student-name" className="font-display pt-3 text-[16px] font-bold">이름</label>
              <input id="student-name" className="field" value={studentName} maxLength={NAME_MAX} autoComplete="name"
                onChange={(event) => setStudentName(event.target.value)} placeholder="이름" />

              <p className="font-display pt-3 text-[16px] font-bold" id="grade-label">학년</p>
              <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-labelledby="grade-label">
                {range(settings.max_grade).map((value) => (
                  <button key={value} type="button" aria-pressed={grade === value} onClick={() => setGrade(value)}
                    className={`chip ${grade === value ? "chip-on" : ""}`}>{value}학년</button>
                ))}
              </div>

              <p className="font-display pt-3 text-[16px] font-bold" id="class-label">반</p>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2" role="group" aria-labelledby="class-label">
                {range(settings.max_class).map((value) => (
                  <button key={value} type="button" aria-pressed={classNo === value} onClick={() => setClassNo(value)}
                    className={`chip px-0 text-[14.5px] whitespace-nowrap sm:text-[15px] ${classNo === value ? "chip-on" : ""}`}>{value}반</button>
                ))}
              </div>
            </div>
          </section>

          <section aria-labelledby="topic">
            <SectionTitle id="topic" note="선택">어떤 이야기인가요?</SectionTitle>
            <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 sm:gap-3" role="radiogroup" aria-labelledby="topic">
              {TOPICS.map((item) => {
                const on = topic === item.value;
                return (
                  <button key={item.value} type="button" role="radio" aria-checked={on}
                    onClick={() => setTopic(on ? null : item.value)}
                    className={`flex min-h-12 items-center gap-2.5 rounded-xl border bg-white px-3 text-left text-[15px] transition sm:gap-3 sm:px-4 sm:text-[15.5px] active:scale-[0.99] ${on ? "border-[var(--brand)] bg-[var(--brand-soft)] font-bold text-[var(--brand-deep)]" : "border-[var(--line)] hover:border-[var(--sage)]"}`}>
                    <span aria-hidden className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-[var(--brand)]" : "border-[#b7bfb0]"}`}>
                      {on && <span className="size-2.5 rounded-full bg-[var(--brand)]" />}
                    </span>
                    {item.label}
                  </button>
                );
              })}
            </div>
            <label className="mt-6 block">
              <span className="font-display mb-2 block text-[16px] font-bold">하고 싶은 말 <span className="text-sm font-medium text-[var(--muted)]">(선택)</span></span>
              <span className="relative block">
                <textarea className="field min-h-32 resize-y py-3 pb-8 leading-6" value={message} maxLength={MESSAGE_MAX}
                  onChange={(event) => setMessage(event.target.value)} placeholder="편하게 적어도 되고, 비워 둬도 괜찮아요." />
                <span className="pointer-events-none absolute right-3 bottom-2.5 text-sm text-[var(--muted)]">{message.length}/{MESSAGE_MAX}</span>
              </span>
            </label>
          </section>

          <section aria-labelledby="privacy">
            <SectionTitle id="privacy">개인정보 수집·이용 안내</SectionTitle>
            <ul className="space-y-1.5 text-[15.5px] leading-6">
              {[
                "수집 항목: 이름, 학년·반, 희망 일시, 상담 주제·하고 싶은 말(쓴 경우)",
                "목적: 상담 일정 확인과 상담 진행",
                "보관: 상담 완료 후 일정 기간이 지나면 삭제",
                "열람: 상담 선생님만 볼 수 있어요",
              ].map((line) => (
                <li key={line} className="flex gap-3">
                  <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-[var(--brand)]" />
                  {line}
                </li>
              ))}
            </ul>
            <label className="panel mt-4 flex min-h-14 cursor-pointer items-center gap-3 px-5">
              <input type="checkbox" className="size-5 shrink-0 accent-[var(--brand)]" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              <span className="font-display font-bold">위 내용에 동의해요</span>
            </label>
          </section>

          <div className="space-y-3">
            {submitError && <p role="alert" className="rounded-xl bg-[#fbe9e7] px-4 py-3 text-[15px] text-[#a3242a]">{submitError}</p>}
            <button type="submit" className="btn-primary" disabled={!ready || submitting}>
              {submitting ? "보내는 중…" : "상담 신청하기"}
            </button>
            {!ready && <p className="text-center text-[15px] text-[var(--muted)]">{missingHint({ slotDate, slotTime, studentName, grade, classNo, consent })}</p>}
          </div>

          <EmergencyNotice />
        </form>
      </main>
    </>
  );
}

function Done({ completed }: { completed: Completed }) {
  const [copied, setCopied] = useState(false);
  const code = formatCode(completed.code);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl space-y-8 px-5 safe-bottom">
        <Hero title="신청이 완료됐어요." subtitle="선생님이 확인하면 상태가 바뀌어요." />
        <section className="card text-center sm:p-8">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-[var(--brand-soft)] text-2xl text-[var(--brand-deep)]">✓</div>
          <p className="font-display mt-4 text-[17px] font-bold">{formatDate(completed.slotDate)} {formatTime(completed.slotTime)}</p>
          <p className="mt-1 text-[15px] text-[var(--muted)]">{PLACE}</p>
          <div className="panel mt-6 p-5">
            <p className="text-sm text-[var(--muted)]">신청번호</p>
            <p className="mt-1 font-mono text-[32px] font-extrabold tracking-[0.2em] text-[var(--brand-deep)]">{code}</p>
            <button type="button" className="btn-ghost mt-3 text-sm"
              onClick={async () => {
                try { await navigator.clipboard.writeText(code); setCopied(true); } catch { setCopied(false); }
              }}>
              {copied ? "복사했어요" : "번호 복사"}
            </button>
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
              번호를 캡처하거나 적어 두세요.<br />이 번호로 선생님이 확인했는지 볼 수 있어요.
            </p>
          </div>
          <Link href={`/status?code=${completed.code}`} className="link mt-6 inline-block">신청 상태 보러 가기 →</Link>
        </section>
        <EmergencyNotice />
      </main>
    </>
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
