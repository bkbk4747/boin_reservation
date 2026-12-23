"use client";

import { useCallback, useEffect, useState } from "react";
import { STATUSES, statusInfo, topicLabel, type StatusValue } from "@/lib/constants";
import { formatCode, formatDate, formatDateTime, formatTime } from "@/lib/date";
import { getBrowserClient } from "@/lib/supabase";
import type { CounselingRequest } from "@/lib/types";

type StatusFilter = "all" | StatusValue;

const STATUS_STYLE: Record<StatusValue, string> = {
  new: "bg-rose-100 text-rose-700",
  checked: "bg-amber-100 text-amber-800",
  done: "bg-[var(--brand-soft)] text-[var(--brand-deep)]",
};

/** 상태 저장. 확인함·상담 완료로 바꾸면 읽은 것으로도 표시한다. */
async function saveStatus(item: CounselingRequest, next: StatusValue) {
  const patch: { status: StatusValue; read_at?: string } = { status: next };
  if (next !== "new" && !item.read_at) patch.read_at = new Date().toISOString();
  const { data, error } = await getBrowserClient().from("requests").update(patch).eq("id", item.id).select().single();
  return error ? null : (data as CounselingRequest);
}

export function RequestsPanel() {
  const [items, setItems] = useState<CounselingRequest[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<CounselingRequest | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const client = getBrowserClient();
    let query = client.from("requests").select("*").order("created_at", { ascending: false }).limit(500);
    if (status !== "all") query = query.eq("status", status);
    if (unreadOnly) query = query.is("read_at", null);
    if (date) query = query.eq("slot_date", date);
    const [list, unread] = await Promise.all([
      query,
      client.from("requests").select("id", { count: "exact", head: true }).is("read_at", null),
    ]);
    if (list.error) setError("목록을 불러오지 못했어요.");
    else {
      setError("");
      setItems(list.data as CounselingRequest[]);
    }
    setUnreadCount(unread.count ?? 0);
    setLoading(false);
  }, [status, unreadOnly, date]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 60_000);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => { window.clearTimeout(first); window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [load]);

  async function open(item: CounselingRequest) {
    setSelected(item);
    if (!item.read_at) {
      const readAt = new Date().toISOString();
      const { error: updateError } = await getBrowserClient().from("requests").update({ read_at: readAt }).eq("id", item.id);
      if (!updateError) {
        const updated = { ...item, read_at: readAt };
        setSelected(updated);
        setItems((current) => current.map((row) => (row.id === item.id ? updated : row)));
        setUnreadCount((count) => Math.max(0, count - 1));
      }
    }
  }

  async function changeRowStatus(item: CounselingRequest, next: StatusValue) {
    if (item.status === next || savingId) return;
    setSavingId(item.id);
    const updated = await saveStatus(item, next);
    setSavingId(null);
    if (!updated) {
      setError(`${item.student_name} 학생의 상태를 바꾸지 못했어요. 다시 눌러 주세요.`);
      return;
    }
    setError("");
    // 필터에 안 맞게 돼도 다음 새로고침까지는 남겨 둔다(잘못 눌렀을 때 바로 되돌릴 수 있게).
    setItems((current) => current.map((row) => (row.id === updated.id ? updated : row)));
    if (!item.read_at && updated.read_at) setUnreadCount((count) => Math.max(0, count - 1));
  }

  async function purgeDone() {
    if (!window.confirm("'상담 완료' 상태인 신청을 모두 삭제할까요?\n삭제하면 되돌릴 수 없어요.")) return;
    const { data, error: purgeError } = await getBrowserClient().rpc("admin_purge_done", { p_older_than_days: 0 });
    if (purgeError) window.alert("삭제하지 못했어요.");
    else window.alert(`${data ?? 0}건을 삭제했어요.`);
    void load();
  }

  return (
    <div className="space-y-3">
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-bold">안 읽은 신청 <span className="text-rose-600">{unreadCount}</span>건</span>
          <label className="ml-auto flex min-h-10 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="size-5 accent-[var(--brand)]" checked={unreadOnly} onChange={(event) => setUnreadOnly(event.target.checked)} />
            안 읽은 것만
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {([["all", "전체"], ...STATUSES.map((item) => [item.value, item.label])] as [StatusFilter, string][]).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}
              className={`chip min-h-10 text-sm ${status === value ? "chip-on" : ""}`}>{label}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-2 whitespace-nowrap">희망 날짜
            <input type="date" className="field min-h-10 w-auto py-1" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          {date && <button type="button" className="text-[var(--brand)] underline" onClick={() => setDate("")}>날짜 해제</button>}
          <button type="button" onClick={() => void load()} className="ml-auto min-h-10 rounded-xl border border-[var(--line)] px-3 font-semibold">새로고침</button>
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-700">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
        {loading ? <p className="p-5 text-[var(--muted)]">불러오는 중…</p> : items.length === 0 ? (
          <p className="p-5 text-[var(--muted)]">조건에 맞는 신청이 없어요.</p>
        ) : (
          <ul className="divide-y divide-[#ecefe7]">
            {items.map((item) => (
              <li key={item.id} className="sm:flex sm:items-center">
                <button type="button" onClick={() => void open(item)} className="flex w-full min-w-0 items-start gap-3 px-4 py-3 text-left hover:bg-[var(--panel)] sm:flex-1">
                  <span aria-label={item.read_at ? "읽음" : "안 읽음"} className={`mt-2 size-2 shrink-0 rounded-full ${item.read_at ? "bg-transparent" : "bg-rose-500"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <strong className={item.read_at ? "font-semibold" : "font-extrabold"}>{item.student_name}</strong>
                      <span className="text-sm text-[var(--muted)]">{item.grade}학년 {item.class_no}반</span>
                      <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[item.status]}`}>{statusInfo(item.status).label}</span>
                    </span>
                    <span className="mt-1 block text-sm text-[var(--ink)]">희망 {formatDate(item.slot_date)} {formatTime(item.slot_time)} · {topicLabel(item.topic)}</span>
                    <span className="mt-0.5 block text-xs text-[#8b9386]">신청 {formatDateTime(item.created_at)}</span>
                  </span>
                </button>
                <div role="group" aria-label={`${item.student_name} 상태 변경`} className="grid shrink-0 grid-cols-3 gap-2 px-4 pb-4 sm:w-80 sm:py-3 sm:pl-2">
                  {STATUSES.map((option) => (
                    <button key={option.value} type="button" aria-pressed={item.status === option.value} disabled={savingId === item.id}
                      onClick={() => void changeRowStatus(item, option.value)}
                      className={`chip min-h-11 whitespace-nowrap px-1 text-sm disabled:opacity-60 ${item.status === option.value ? "chip-on" : ""}`}>{option.label}</button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="pt-2 text-right">
        <button type="button" onClick={purgeDone} className="min-h-10 rounded-xl px-3 text-sm font-semibold text-rose-600 hover:bg-rose-50">
          상담 완료 건 모두 삭제
        </button>
      </div>

      {selected && (
        <Detail
          item={selected}
          onClose={() => setSelected(null)}
          onChanged={(updated) => {
            setSelected(updated);
            setItems((current) => current.map((row) => (row.id === updated.id ? updated : row)));
          }}
          onDeleted={(id) => {
            setSelected(null);
            setItems((current) => current.filter((row) => row.id !== id));
          }}
        />
      )}
    </div>
  );
}

function Detail({ item, onClose, onChanged, onDeleted }: {
  item: CounselingRequest;
  onClose: () => void;
  onChanged: (item: CounselingRequest) => void;
  onDeleted: (id: string) => void;
}) {
  const [memo, setMemo] = useState(item.teacher_memo ?? "");
  const [notice, setNotice] = useState("");
  const client = getBrowserClient();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function changeStatus(next: StatusValue) {
    const updated = await saveStatus(item, next);
    if (!updated) setNotice("상태를 바꾸지 못했어요.");
    else { onChanged(updated); setNotice(""); }
  }

  async function saveMemo() {
    const { data, error } = await client.from("requests").update({ teacher_memo: memo.trim() || null }).eq("id", item.id).select().single();
    if (error) setNotice("메모를 저장하지 못했어요.");
    else { onChanged(data as CounselingRequest); setNotice("메모를 저장했어요."); }
  }

  async function remove() {
    if (!window.confirm(`${item.student_name} 학생의 신청을 삭제할까요?\n삭제하면 되돌릴 수 없어요.`)) return;
    const { error } = await client.from("requests").delete().eq("id", item.id);
    if (error) setNotice("삭제하지 못했어요.");
    else onDeleted(item.id);
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-[#1f2a1e]/40 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="신청 상세"
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 safe-bottom sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold">{item.student_name} <span className="text-base font-semibold text-[var(--muted)]">{item.grade}학년 {item.class_no}반</span></h2>
            <p className="mt-1 text-sm text-[var(--muted)]">신청번호 {formatCode(item.request_code)} · 신청 {formatDateTime(item.created_at)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="size-10 shrink-0 rounded-full bg-[var(--panel)] text-lg">✕</button>
        </div>

        <dl className="mt-4 space-y-2 rounded-2xl bg-[var(--panel)] p-4 text-[15px]">
          <div className="flex gap-3"><dt className="w-20 shrink-0 text-[var(--muted)]">희망</dt><dd className="font-semibold">{formatDate(item.slot_date, true)} {formatTime(item.slot_time)}</dd></div>
          <div className="flex gap-3"><dt className="w-20 shrink-0 text-[var(--muted)]">주제</dt><dd>{topicLabel(item.topic)}</dd></div>
          <div className="flex gap-3"><dt className="w-20 shrink-0 text-[var(--muted)]">하고 싶은 말</dt><dd className="whitespace-pre-wrap break-words">{item.message ?? "—"}</dd></div>
        </dl>

        <p className="mb-2 mt-5 text-sm font-bold">상태</p>
        <div className="grid grid-cols-3 gap-2">
          {STATUSES.map((status) => (
            <button key={status.value} type="button" aria-pressed={item.status === status.value}
              onClick={() => void changeStatus(status.value)}
              className={`chip text-sm ${item.status === status.value ? "chip-on" : ""}`}>{status.label}</button>
          ))}
        </div>

        <label className="mt-5 block">
          <span className="mb-2 block text-sm font-bold">선생님 메모 <span className="font-medium text-[#8b9386]">(학생에게 보이지 않아요)</span></span>
          <textarea className="field min-h-28 py-3 leading-6" maxLength={2000} value={memo} onChange={(event) => setMemo(event.target.value)} />
        </label>
        <button type="button" onClick={saveMemo} className="btn-primary mt-2 min-h-12 text-base">메모 저장</button>

        {notice && <p role="status" className="mt-3 text-sm text-[var(--muted)]">{notice}</p>}

        <button type="button" onClick={remove} className="mt-5 min-h-11 w-full rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50">이 신청 삭제</button>
      </div>
    </div>
  );
}
